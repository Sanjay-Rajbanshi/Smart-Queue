# 06 — Security, Testing & Deployment

> **Document Purpose:** Establish SmartQueue's security architecture, verification and automated testing strategy (including the 12 core reliability/concurrency test cases), and local/production deployment & operational practices (`PROPOSED`).  
> **Primary Source:** [Details.md](./Details.md) Sections 4, 13, 14, 15, and 16.  
> **Status Note:** Security middleware, Identity/JWT, Testcontainers test suites, and Docker deployment manifests are `PROPOSED` and not yet implemented in the repository (`SmartQueue.Tests` does not exist yet). Hosting provider selection remains `OPEN` (`OD-11`).

---

## 1. Security Architecture (`PROPOSED`)

### 1.1 Authentication, Password Hashing & Token Management

- **ASP.NET Core Identity + JWT:**
  - User passwords are never stored in plaintext; ASP.NET Core Identity hashes passwords using salted adaptive key derivation (PBKDF2-HMAC-SHA256 / ASP.NET Core Identity v3 default or upgraded work factors).
  - Access tokens are short-lived **JWTs** (e.g., 15 minutes) signed with server-held asymmetric/symmetric keys (`Jwt:SigningKey` via secret manager, never committed).
  - Refresh tokens are cryptographically random opaque tokens stored hashed in the database and **rotated on every `/api/auth/refresh`** with reuse detection/revocation.
- **Transport Security (HTTPS):**
  - All REST API and SignalR WebSocket (`WSS`) traffic must run exclusively over **TLS/HTTPS** in staging and production. (`UseHttpsRedirection()` is present in `Program.cs` `IMPLEMENTED`.)

### 1.2 Scoped Role-Based Access Control (RBAC)

| Role (`PROPOSED`) | Tenant Scope | Permitted Capabilities | Denied Capabilities |
|---|---|---|---|
| `PlatformAdmin` | Platform-wide | Manage `Organizations` registry and global platform configuration. | Direct impersonation or tampering with live branch customer service flows unless explicitly audited. |
| `OrgAdmin` | Single `OrganizationId` | Full admin over own org's branches, departments, services, queues, counters, staff, policies, and audit views. | Any access to another organization or platform registry. |
| `BranchAdmin` | Single `(OrganizationId, BranchId)` | Configure services/queues/counters, assign staff, pause/resume queues, manage displays in assigned branch. | Access to other branches or org-level billing/registry. |
| `Receptionist` | Assigned `BranchId` | Issue walk-in tokens, view branch queues, permitted cancellations. | Org-wide configuration, counter assignments, cross-branch mutations. |
| `CounterStaff` | Assigned `BranchId` / `CounterId` | Open/close assigned counter, `Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`. | Cross-branch operations, admin setup, calling tokens for unassigned counters. |
| `Customer` | Global self-owned data | Register/login, scan QR, create join session, create/view/cancel own tokens, manage own profile & devices. | Viewing other customers' tokens, staff/admin endpoints, display QR endpoints. |
| `DisplayClient` | Assigned `BranchId` / `ServiceId` | Fetch rotating dynamic QR (`GET /services/{serviceId}/qr`) and subscribe to public live board SignalR updates. | Mutating queue state, reading customer PII or profiles. |

### 1.3 Tenant Isolation & Object-Level Authorization

- **Never Trust Client Tenant Inputs:** Server resolves `OrganizationId` from the authenticated user's verified `StaffMemberships` / `DisplayClient` claims or from the validated `QrCredential`/`Queue` record.
- **Object-Level Authorization (IDOR / BOLA Prevention):**
  - Every `GET /tokens/{tokenId}`, `POST /tokens/{tokenId}/cancel`, `POST /counters/{counterId}/call-next`, or `POST /queues/{queueId}/pause` verifies **both** the caller's role **and** ownership/scope against the target entity's `OrganizationId`, `BranchId`, `CounterId`, or `CustomerUserId`.
  - Cross-tenant resource lookups return `403 Forbidden` or `404 Not Found` (avoiding cross-tenant existence leakage) and write an `AuditLogs` entry.
  - Backed by EF Core Global Query Filters, composite tenant foreign keys, and optional PostgreSQL Row-Level Security (`PROPOSED` — see [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md#14-defense-in-depth-tenant-isolation-proposed-under-option-a)).

### 1.4 QR Credential Security

- **Short-Lived & Server-Time Validated:** `QrCredentials` rotate every **30 seconds** and are validated strictly against server UTC time (`expires_at > NOW()`).
- **Minimal Payload:** QR encodes only a short-lived signed/opaque token—**never** customer info, staff tokens, or database connection strings (`Details.md` Sec 4).
- **Protected QR Endpoint:** `GET /api/services/{serviceId}/qr` requires authenticated `DisplayClient` or branch staff credentials so external scrapers cannot harvest live QR codes remotely.
- **Rate Limiting & Input Validation:**
  - `FluentValidation` validates all DTOs before domain execution.
  - ASP.NET Core Rate Limiting throttles `/auth/*`, `/services/*/qr`, `/queue-join-sessions`, and `/tokens` per IP and per user ID to mitigate credential stuffing and token-flooding abuse.

### 1.5 Data Minimization, Public Display Privacy & Audit Logging

- **Data Minimization (`Details.md` Sec 13):** Store only minimal customer identity fields (name, contact, device token). **Never store bank account numbers, financial transaction details, national IDs, or medical/diagnostic records.**
- **Public Display Privacy (`Details.md` Sec 9):** Public TV/monitor boards display **only** token numbers (e.g., `D-025`), counter names (`Counter 02`), and queue state—**never** customer names, phone numbers, or service/medical notes.
- **Audit Logging:** `AuditLogs` and `TokenStatusHistory` record sensitive configuration changes, staff queue operations (`Skip`, `Recall`, `Pause`, `WalkIn`), and authorization denials with `actor_user_id`, `organization_id`, `correlation_id`, and UTC timestamp.
- **Secret Management:** Store JWT signing keys, PostgreSQL credentials, and Firebase service account JSON strictly in environment variables, `dotnet user-secrets` (local dev), or a production secret store—never in `appsettings.json` or Git.

> **Compliance Note:** SmartQueue follows privacy-conscious data minimization and technical isolation practices (`Details.md` Sec 13); no external regulatory certifications (e.g., HIPAA, PCI-DSS, SOC 2) are claimed.

---

## 2. Testing & Quality Assurance Strategy (`PROPOSED`)

### 2.1 Testing Layers & Tooling

| Test Layer | Tooling (`PROPOSED`) | Scope & Focus |
|---|---|---|
| **Unit Tests** | `xUnit` | `QueueToken` state-machine transitions, invalid transition rejection, waiting-ahead position calculation, threshold-crossing & urgency logic, FluentValidation rules. |
| **API & Integration Tests** | `xUnit` + `WebApplicationFactory` + `Testcontainers` (PostgreSQL) | Full HTTP pipeline against a **real PostgreSQL container** (never InMemory provider, which lacks row locks, partial unique indexes, and RLS). |
| **Concurrency Tests** | `xUnit` + parallel `Task.WhenAll` + `Testcontainers` | Real multi-connection contention on daily sequences, single-use join sessions, and `FOR UPDATE SKIP LOCKED` multi-counter dispatch. |
| **Multi-Tenancy & AuthZ Tests** | `xUnit` + `Testcontainers` | Verify Tenant A cannot read/mutate Tenant B queues, counters, tokens, or displays; verify global query filters + RLS behavior. |
| **SignalR & Notification Tests** | `Microsoft.AspNetCore.SignalR.Client` + mock `IPushNotificationSender` | Verify group isolation, post-commit emission, reconnect REST sync + stale revision discard, outbox retries, and dead-token deactivation. |
| **Client Integration Tests** | Android (`JUnit`, `Espresso`), Angular (`Jasmine`/`Karma` or `Vitest`) | DTO serialization, idempotency header handling, QR expiry UX, double-submit prevention, SignalR client state reducer. |
| **End-to-End (E2E) Pilot Verification** | Docker Compose stack + real Android device + desktop browser | Full Scan -> Confirm -> Wait -> Threshold Alert -> Call Next -> Start -> Complete -> History journey (`Details.md` Sec 14 & 15). |

### 2.2 Core Practical Test Cases (`TC-01` to `TC-12`)

Every test case below maps directly to `Details.md` Sections 13–15 and [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md#5-requirements-traceability-matrix):

| Test ID | Scenario | Setup / Execution | Expected System & PostgreSQL Assertions |
|---|---|---|---|
| **`TC-01`** | **100 simultaneous customer joins** | Create 100 distinct authenticated customers with valid `QueueJoinSessions` on the same queue; fire 100 concurrent `POST /api/tokens` requests via `Task.WhenAll`. | All 100 succeed (`201 Created`); tokens receive exact contiguous numbers `001` through `100` with **zero duplicates**; `QueueDailySequences.LastNumber == 100`; all 100 `QueueJoinSessions` marked consumed; 100 `OutboxMessages` created. |
| **`TC-02`** | **Duplicate joining requests (retry & multi-device)** | (a) Same customer replays `POST /api/tokens` with same `Idempotency-Key` (and separately with a second session from a second phone); (b) concurrent identical submits. | Exactly **one** active token created in DB; idempotent retry returns the original token (`200 OK`); second session/device blocked by partial unique active-token constraint (`409 Conflict`). |
| **`TC-03`** | **Two staff members calling next simultaneously** | Queue has `D-001` and `D-002` `Waiting`; Counter 01 and Counter 02 open; fire two concurrent `POST /counters/{id}/call-next` requests. | Both succeed (`200 OK`); Counter 01 receives `D-001` and Counter 02 receives `D-002` (or vice versa); **no token assigned to both counters**; queue waiting count drops by 2. |
| **`TC-04`** | **Invalid token transitions** | Attempt `Waiting -> Completed`, `Completed -> Called`, `Skipped -> Completed`, `InService -> Cancelled`, or `StartService` from wrong counter. | Every invalid transition returns `409 Conflict` / `403 Forbidden`; DB row status and `TokenStatusHistory` remain unchanged. |
| **`TC-05`** | **Skip and recall workflow** | Counter 01 calls `D-001`; wait grace period (`OD-05`); staff calls `POST /tokens/{id}/skip`; later staff calls `POST /tokens/{id}/recall`. | `Skip` sets `Skipped` and frees Counter 01; `Skipped` token is never auto-marked `Completed`; `Recall` transitions `Skipped -> Called` onto an open counter and appends `Recalled` entry in `TokenStatusHistory` + `AuditLogs`. |
| **`TC-06`** | **Business-date rollover (`Asia/Kathmandu`)** | Issue tokens on `2026-12-14` (`D-001`..`D-015` in NPT); advance `IDateTimeProvider` past `2026-12-14T18:15:00Z` (`2026-12-15 00:00:00 +05:45`); issue next token. | New token allocates `D-001` for `business_date = 2026-12-15`; prior day's `D-001`..`D-015` records remain intact and queryable in history. |
| **`TC-07`** | **Cross-tenant access attempt** | Authenticate `OrgAdmin` or `CounterStaff` of Organization A; attempt `GET/POST` against Organization B's queue, counter, token, or QR endpoint. | Rejected (`403` / `404`); zero Org B rows returned or modified; `AuditLogs` records denial; PostgreSQL RLS + EF Core query filter verified. |
| **`TC-08`** | **Expired QR credentials & expired sessions** | (a) Scan QR whose 30s `expires_at` passed; (b) scan live QR (`t=10s`), wait 35s for QR rotation (`t=45s`), then confirm `QueueJoinSession` (`< 60s`); (c) wait `> 60s` and confirm. | (a) Rejected with `410 Gone (QR_EXPIRED)`; (b) **Succeeds** because valid session survives QR rotation; (c) Rejected with `410 Gone (JOIN_SESSION_EXPIRED)`. |
| **`TC-09`** | **Backend restart mid-operation** | Commit tokens `D-001`..`D-005` and pending `OutboxMessages`; terminate and restart the API host process. | All committed tokens, `QueueDailySequences`, `Queue.Revision`, and pending `OutboxMessages` persist in PostgreSQL; outbox worker resumes dispatching pending alerts after restart. |
| **`TC-10`** | **SignalR disconnect, reconnect & stale revisions** | Connect client (`revision 10`); drop SignalR connection while staff advances queue to `revision 12`; reconnect client, fetch REST snapshot (`revision 12`), then inject delayed SignalR frame (`revision 11`). | Client displays `revision 12` from REST snapshot and **ignores** stale `revision 11` frame without regressing UI state. |
| **`TC-11`** | **FCM failure, retry & invalid device deactivation** | Mock FCM returning `503 Unavailable` twice then `200 OK` for Device A, and `UNREGISTERED` for Device B. | Worker retries Device A with backoff until `Sent` in `NotificationLogs`; Worker marks Device B `DeviceRegistrations.is_active = false` immediately and stops retrying it. |
| **`TC-12`** | **Duplicate outbox processing** | Run two concurrent outbox worker instances (or simulate worker crash after FCM send before marking `Processed` and re-run). | `FOR UPDATE SKIP LOCKED` prevents concurrent claim; `NotificationLogs(token_id, deduplication_key)` unique constraint prevents sending duplicate customer alerts. |

---

## 3. Deployment & Operations (`PROPOSED` / Hosting `OPEN`)

### 3.1 Local Development Environment

Required developer toolchain (`Details.md` Sec 2 & 15):

- **.NET 10 SDK** (backend solution `Backend/SmartQueue/SmartQueue.slnx`)
- **Docker & Docker Compose** (local PostgreSQL, pgAdmin, and Testcontainers execution)
- **Android Studio + JDK 11+** (`Android/SmartQueue`)
- **Node.js LTS + Angular CLI** (for the upcoming Angular web portal)
- **Git & GitHub**

### 3.2 Local Docker & PostgreSQL Setup (`PROPOSED`)

Illustrative `docker-compose.yml` topology for local development (uses placeholder environment variables—never hardcode real passwords):

```yaml
services:
  postgres:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB: smartqueue_dev
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  pgadmin:
    image: dpage/pgadmin4:latest
    environment:
      PGADMIN_DEFAULT_EMAIL: ${PGADMIN_EMAIL}
      PGADMIN_DEFAULT_PASSWORD: ${PGADMIN_PASSWORD}
    ports:
      - "5050:80"
    depends_on:
      - postgres

volumes:
  pgdata:
```

### 3.3 Environment Configuration, Secrets & Migrations

- **Configuration Hierarchy:**
  - `appsettings.json` / `appsettings.Development.json`: Non-sensitive defaults only (log levels, QR rotation seconds `30`, join session seconds `60`, default timezone `Asia/Kathmandu`).
  - `dotnet user-secrets` (local) / Environment Variables or Cloud Secret Store (production): `ConnectionStrings__DefaultConnection`, `Jwt__SigningKey`, `Firebase__ServiceAccountJson`.
- **Database Migrations (`PROPOSED`):**
  1. Replace `Microsoft.EntityFrameworkCore.SqlServer` and `UseSqlServer` in `SmartQueue.Infrastructure` / `Program.cs` with `Npgsql.EntityFrameworkCore.PostgreSQL`.
  2. Define all entity configurations, indexes, and RLS policies; generate versioned EF Core migrations (`dotnet ef migrations add ...`).
  3. Run migrations explicitly in CI/CD release steps (or controlled startup migration gate for pilot) rather than ad-hoc manual DB edits.

### 3.4 Production Deployment Considerations (`OPEN` Hosting)

Per `Details.md` Section 15, **production hosting choices and operating costs remain `OPEN` (`OD-11`)**. Before pilot launch, the team must finalize and verify:

| Operational Area | Pre-Launch Requirement (`PROPOSED`) |
|---|---|
| **Hosting & PostgreSQL** | Decide VPS/container host vs cloud PaaS, and managed PostgreSQL vs self-hosted Docker PostgreSQL (`OPEN`). |
| **Domain, DNS & HTTPS** | Configure custom domain, automated TLS certificates (e.g., Let's Encrypt / reverse proxy TLS termination), and HTTP-to-HTTPS redirects. |
| **Reverse Proxy & WebSockets** | Configure Nginx / Caddy / cloud load balancer with WebSocket upgrade support (`Upgrade`, `Connection`) and appropriate idle timeouts for **SignalR**. |
| **Logging & Monitoring** | Configure **Serilog** structured logging (stdout/file/sink) with correlation IDs, request latency, outbox backlog depth, and health check monitoring (`/api/health`). |
| **Backup, Restore & Recovery** | Schedule automated encrypted PostgreSQL backups + WAL retention, execute a documented restore drill (`Details.md` Sec 14 & 15), and publish incident recovery runbooks (e.g., stuck outbox recovery, emergency queue pause). |

---

## Related Documentation

- [03 — System Architecture](./03-system-architecture.md) — Clean Architecture layers and middleware pipeline
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — RLS policies, database constraints, and backup trade-offs
- [05 — API & Integrations](./05-api-and-integrations.md) — API endpoints, SignalR reconnect sync, and FCM outbox
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — Verification phase, open decisions (`OD-11`), and requirements traceability (`TC-01`–`TC-12`)
