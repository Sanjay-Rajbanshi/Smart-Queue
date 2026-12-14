# 07 — Delivery Roadmap, Open Decisions & Traceability

> **Document Purpose:** Track SmartQueue's 8-phase delivery roadmap, MVP/pilot readiness criteria, unresolved product and technical decisions (`OPEN`), Architecture Decision Records (`PROPOSED`), verified source/codebase inconsistencies, and full requirements traceability.  
> **Primary Source:** [Details.md](./Details.md) Sections 14, 15, and 16.  
> **Governance Notice:** Per [Details.md](./Details.md) (*"Status: Planning specification • Pending team approval of open decisions"*), **no proposed recommendation or ADR in this document is `APPROVED`**. All recommendations remain `PROPOSED` until formal team sign-off.

---

## 1. Proposed Delivery Roadmap (8 Phases — `PROPOSED`)

### 1.1 Phase Breakdown

| Phase | Objectives | Major Deliverables | Dependencies | Testing Milestones | Definition of Completion |
|---|---|---|---|---|---|
| **1. Product Validation** | Validate product fit with target Nepali organizations; close `OPEN` policy and schema gaps before heavy coding. | Client discovery interviews (clinic/lab/service center); pilot partner selection; resolved `OD-01`–`OD-12`; finalized 22-entity ERD & OpenAPI/SignalR contracts. | None | Contract & schema review sign-off; policy test matrix finalized. | All MVP business rules, tenancy model, ERD, and API DTOs signed off by team. |
| **2. Backend Foundation** | Stand up production-grade `.NET 10` Clean Architecture + PostgreSQL persistence and scoped RBAC. | Migrate `SqlServer` -> `Npgsql`; `SmartQueue.Tests` project; EF Core 22-entity configs & migrations; Identity + JWT + refresh tokens; tenant middleware & RLS; Org/Branch/Service/Queue/Counter admin APIs. | Phase 1 | `xUnit` + `Testcontainers` integration tests for auth, RBAC, and `TC-07` cross-tenant isolation. | Admin can configure org hierarchy and staff scopes; cross-tenant isolation tests pass 100%. |
| **3. Queue Engine** | Build core concurrent QR joining, token numbering, and multi-counter state machine. | 30s rotating `QrCredentials`; 60s single-use `QueueJoinSessions`; atomic `QueueDailySequences` (`Asia/Kathmandu`); `JoinQueue`, `CreateWalkInToken`, `CallNext`, `StartService`, `Complete`, `CompleteAndNext`, `Skip`, `Recall`, `Cancel`, `Pause`/`Resume`. | Phase 2 | Unit tests on all state transitions (`TC-04`); `Testcontainers` concurrency tests (`TC-01`, `TC-02`, `TC-03`, `TC-05`, `TC-06`, `TC-08`). | Zero duplicate tokens under 100-way concurrency; zero multi-counter collisions; invalid transitions rejected. |
| **4. Client Applications** | Implement Customer Android app and Angular Staff/Admin/Public Display portals against agreed contracts. | Android: Auth, Service Confirm, Digital Token, History, Profile, CameraX/ML Kit wired to API. Angular: Staff Dashboard, Admin Console, Rotating QR Display, Live Token Display (zero PII). | Phase 1, 3 | Android JUnit/Espresso & Angular component/service tests; double-submission & QR expiry UX tests. | End-to-end REST flows operate from Android and Angular against live backend. |
| **5. Real-Time Synchronization** | Deliver instant live updates across phones, staff dashboards, and lobby displays. | SignalR hub (`/hubs/queue`) with server-authorized groups, post-commit emission of all 11 events, monotonic `revision` tracking, client reconnect REST sync. | Phase 3, 4 | SignalR integration & reconnect/stale-revision tests (`TC-10`). | Waiting counts, token calls, and public boards update in real time and recover cleanly after disconnects. |
| **6. Notifications** | Deliver reliable background advance alerts and call notifications via FCM + Outbox. | `DeviceRegistrations` API; threshold-crossing evaluator (`10`, `5`, `2`, `TokenCalled`, `QueuePaused`); urgency prioritization & dedup; `.NET BackgroundService` outbox worker with retries & invalid token cleanup. | Phase 3, 5 | Outbox & mocked FCM tests (`TC-09`, `TC-11`, `TC-12`); physical Android background push verification. | Outbox survives restarts; transient errors retry; duplicate alerts never sent; dead tokens deactivated. |
| **7. Verification** | Validate full-system reliability, security hardening, concurrency, and operations before pilot. | Full E2E test suite (`TC-01`–`TC-12`); rate limiting & security audit; Serilog monitoring; Docker/production env setup; PostgreSQL backup & restore drill. | Phase 4, 5, 6 | All automated CI suites green; load/concurrency soak pass; documented backup/restore drill completed. | Every pilot acceptance criterion verified with recorded test evidence. |
| **8. Pilot Deployment** | Deploy to one low-risk pilot organization (small clinic, diagnostic lab, or service center) and validate in real operations. | Production/pilot deployment (`OD-11`); onboard 1 pilot org; staff & receptionist training; live observation of walk-in + QR fairness; post-pilot refinement backlog. | Phase 7 | Real-world pilot observation checklist; staff usability & notification delivery telemetry review. | Pilot org runs live daily queues reliably without manual DB intervention or duplicate/lost tokens. |

### 1.2 MVP Acceptance Criteria & Pilot Readiness Checklist (`PROPOSED`)

Per `Details.md` Section 14, pilot readiness requires **verified operational reliability**, not merely completed UI screens:

- [ ] **Hierarchy & Isolation:** Organizations, branches, services, queues, counters, and scoped staff can be configured; cross-tenant isolation (`TC-07`) passes.
- [ ] **QR & Concurrency:** Dynamic QR rotates every 30s and supports concurrent scans; 100 simultaneous joins (`TC-01`) and duplicate retries (`TC-02`) never issue duplicate tokens.
- [ ] **Multi-Counter & Walk-Ins:** Multiple counters `Call Next` safely (`TC-03`); staff can `Start`, `Complete`, `Complete & Next`, `Skip`, and `Recall` (`TC-04`, `TC-05`); walk-in tokens share the exact same sequence and FIFO fairness.
- [ ] **Real-Time & Outbox/FCM:** Customers and public displays receive post-commit SignalR updates; outbox worker processes threshold alerts, retries transient failures (`TC-11`), avoids duplicates (`TC-12`), and survives restarts (`TC-09`).
- [ ] **Recovery & Rollover:** Reconnection fetches authoritative REST state and rejects stale revisions (`TC-10`); daily sequences reset at `Asia/Kathmandu` midnight (`TC-06`) while retaining historical records.
- [ ] **Operations:** Automated test suite covers critical transitions and concurrency paths; PostgreSQL backup and restore drill is documented and tested.

---

## 2. Open-Decision Register (`OPEN`)

All 12 unresolved decisions from `Details.md` Section 16 (and referenced throughout V2.0) are tracked below.

### `OD-01` — Shared Database vs Database per Organization
- **Current Specification:** `Details.md` Sec 10 & 16 leave tenancy model unfinalized; Option A (Shared DB) is recommended for MVP.
- **Why It Matters:** Determines `SmartQueueDbContext` connection routing, EF Core migration tooling, RLS policies, backup/restore procedures, and hosting cost.
- **Available Options:** (1) Shared PostgreSQL DB with `OrganizationId` + query filters + RLS; (2) Database-per-organization (`smartqueue_master` + `org_NNN`).
- **Recommended Default (`PROPOSED`):** Option 1 — Shared PostgreSQL Database with defense-in-depth isolation (`ADR-003`).
- **Risks & Trade-offs:** Shared DB reduces pilot cost and migration complexity, but single-tenant point-in-time restore is harder and requires strict query/RLS discipline to prevent cross-tenant leaks.
- **Status:** `OPEN`

### `OD-02` — Customer Authentication & Phone Verification
- **Current Specification:** `Details.md` Sec 8 & 16 require a universal customer account; `Android/.../RegisterActivity.java` mentions *"OTP integration is next"*, while SMS/WhatsApp are marked excluded initially in Sec 14.
- **Why It Matters:** SMS OTP in Nepal incurs per-SMS gateway cost and vendor onboarding; unverified phone numbers risk fake accounts or unreachable customers.
- **Available Options:** (1) Email + password (optional email verification); (2) Phone number + SMS OTP; (3) Phone/Email + password without OTP for pilot, adding SMS OTP later.
- **Recommended Default (`PROPOSED`):** Clarify before Phase 2; email + password (or local registration without paid SMS gateway) aligns best with `Details.md` Sec 14 excluding SMS/WhatsApp initially.
- **Risks & Trade-offs:** Deferring SMS OTP avoids recurring gateway costs during free/low-cost pilot, but lowers phone-number trust and prevents phone-based password recovery via SMS.
- **Status:** `OPEN`

### `OD-03` — Simultaneous Active Tokens Across Multiple Services
- **Current Specification:** `Details.md` Sec 5 enforces *one active token per customer per queue*, but Sec 16 leaves open whether a customer can hold active tokens across **different** services/branches simultaneously.
- **Why It Matters:** In a diagnostic lab or hospital, a patient may legitimately need both *Billing* and *Sample Collection* tokens, whereas unrestricted multi-queue joining could let users hog spots.
- **Available Options:** (1) Allow 1 active token per queue, unlimited across distinct queues; (2) Cap total active tokens per customer globally or per branch (e.g., max 2–3); (3) Allow only 1 active token platform-wide.
- **Recommended Default (`PROPOSED`):** Allow 1 active token per queue, with a configurable per-branch or global cap (e.g., max 3 active tokens) if needed.
- **Risks & Trade-offs:** Platform-wide cap of 1 breaks realistic hospital/lab multi-step visits; unlimited cross-queue joining increases abandonment/no-show rates if abused.
- **Status:** `OPEN`

### `OD-04` — Department, Service & Queue Relationships + Timezone Ownership
- **Current Specification:** `Details.md` Sec 3 notes *"The exact department/service relationship will be finalized in the schema"*; Sec 5 ties business date to *organization* timezone, while existing `Branch.cs` stores `TimeZoneId`.
- **Why It Matters:** Directly dictates foreign keys and unique constraints in EF Core initial migrations.
- **Available Options:** (1) `Department` optional under `Branch` (`Branch -> optional Department -> Service -> 1:1 Queue`); (2) Org-level `Department` templates; (3) `TimeZoneId` on `Branch` (with `Organization` default `'Asia/Kathmandu'`).
- **Recommended Default (`PROPOSED`):** Branch-scoped optional `Department`, 1:1 `Service -> Queue` per branch for MVP, and `TimeZoneId` on `Branch` defaulting to `'Asia/Kathmandu'`.
- **Risks & Trade-offs:** Overly flexible M:N Service–Queue modeling complicates QR display mapping and staff UI for little pilot benefit.
- **Status:** `OPEN`

### `OD-05` — Customer Absence Grace Period
- **Current Specification:** `Details.md` Sec 6 & 9 state staff can skip an absent customer *"after a configurable grace period"*, without specifying default duration or hard server enforcement vs advisory warning.
- **Why It Matters:** Too short a grace period frustrates returning customers; too long stalls physical counters and delays everyone behind.
- **Available Options:** (1) Configurable per service/queue (e.g., 120s–300s) enforced server-side before `Skip` succeeds; (2) Configurable countdown displayed to staff with supervisor override; (3) Staff discretion with no server timer lock.
- **Recommended Default (`PROPOSED`):** Configurable per queue (e.g., 180 seconds default) with UI countdown and optional supervisor override (`OPEN` exact seconds).
- **Risks & Trade-offs:** Hard timer lock could stall a counter if a customer visibly left; pure discretion risks premature skipping and disputes.
- **Status:** `OPEN`

### `OD-06` — Skip, Recall & Reinsertion Policy
- **Current Specification:** `Details.md` Sec 6 specifies `Called -> Skipped -> Called (recall)` and states *"reinsertion/recall policy remains open"*.
- **Why It Matters:** Affects `RecallToken` business logic, waiting-position fairness, and how skipped customers are handled if they return late.
- **Available Options:** (1) Direct `Recall` onto calling counter when ready (max `N` recalls, e.g., 1 or 2); (2) Reinsert `Skipped` token back into `Waiting` shifted `+K` positions behind current head; (3) Auto-expire `Skipped` tokens after `M` minutes or end of day.
- **Recommended Default (`PROPOSED`):** Direct auditable `Recall` (`Skipped -> Called`) capped at a configurable max recall count (e.g., 1–2) before requiring a new token (`OPEN` final rule).
- **Risks & Trade-offs:** Immediate recall ahead of waiting customers can feel unfair if overused; reinsertion `+K` adds sequence-ordering complexity to `Waiting` queries.
- **Status:** `OPEN`

### `OD-07` — Customer & Staff Cancellation Rules
- **Current Specification:** `Details.md` Sec 8 & 16 note *"Offer cancellation when eligible"* and list cancellation rules as outstanding.
- **Why It Matters:** Cancelling a `Waiting` token is safe, whereas cancelling an already-`Called` token mid-handoff at a counter requires clear synchronization.
- **Available Options:** (1) Customer may cancel only while `Waiting` (staff handles `Called` via `Skip`/`Cancel`); (2) Customer may cancel in `Waiting` or `Called` (automatically freeing the counter).
- **Recommended Default (`PROPOSED`):** Customer self-cancellation allowed in `Waiting`; `Called` cancellation restricted to staff/receptionist (or allowed with instant counter notification).
- **Risks & Trade-offs:** Allowing customer cancel while `Called` helps clear phantom waits, but if customer cancels just as staff clicks `Start Service`, race conditions yield `409 Conflict` UX friction.
- **Status:** `OPEN`

### `OD-08` — Queue Closing & Overnight Handling
- **Current Specification:** `Details.md` Sec 5, 13, 16 state business dates roll over in `Asia/Kathmandu` and start at `001`, while closing/overnight handling remains `OPEN`.
- **Why It Matters:** Unserved tokens at closing time (`Waiting`, `Called`, `Skipped`) would block next-day `active token` uniqueness or pollute morning queues if left dangling.
- **Available Options:** (1) Staff "Close Day" action + scheduled overnight job marks remaining non-terminal tokens `Expired` at closing/midnight; (2) Block joins after operating hours while letting open counters finish remaining tokens; (3) Carry over (explicitly risky for daily `001` numbering).
- **Recommended Default (`PROPOSED`):** Auto-transition remaining `Waiting`/`Called`/`Skipped` tokens from prior `BusinessDate` to `Expired` at business-date rollover (plus manual end-of-day close button).
- **Risks & Trade-offs:** Overnight auto-expiry ensures clean `001` morning starts and frees active-token locks, assuming Nepal service orgs do not operate continuous 24-hour walk-in queues in MVP.
- **Status:** `OPEN`

### `OD-09` — Priority Queue Rules
- **Current Specification:** `Details.md` Sec 1 explicitly excludes emergency triage from MVP; Sec 16 lists priority rules as an outstanding decision.
- **Why It Matters:** Introducing priority lanes (elderly, pregnant, VIP, urgent) changes `Call Next` SQL ordering (`ORDER BY priority DESC, sequence_number ASC`) and waiting-ahead math.
- **Available Options:** (1) Strict FIFO only for MVP; (2) Separate dedicated service/queue for priority counters; (3) Weighted priority levels inside a shared queue (post-MVP).
- **Recommended Default (`PROPOSED`):** Strict FIFO in MVP; organizations needing priority handling can configure a separate service queue during pilot (`DEFERRED` weighted priority).
- **Risks & Trade-offs:** Strict FIFO keeps `Call Next` and position math simple and transparent; organizations with mandatory senior-citizen counters can model a dedicated queue without code changes.
- **Status:** `OPEN`

### `OD-10` — Walk-In Printing & Hardware Requirements
- **Current Specification:** `Details.md` Sec 9 & 16 state printed walk-in tokens are *"optional depending on hardware"* and list printing needs as open.
- **Why It Matters:** Thermal receipt printers (USB/Bluetooth/ESC-POS) from a browser-based Angular app require WebUSB/print-dialog flows or a local print bridge.
- **Available Options:** (1) Browser print dialog (`window.print()`) with thermal CSS layout; (2) Verbal/handwritten token slip by receptionist (zero printer hardware); (3) Dedicated local print agent (post-MVP).
- **Recommended Default (`PROPOSED`):** Support clean browser print CSS for optional thermal/desk printing alongside zero-hardware verbal/slip issuance for pilot.
- **Risks & Trade-offs:** Browser print dialog adds one click per walk-in token if printing is enabled; native print bridge adds desktop install complexity.
- **Status:** `OPEN`

### `OD-11` — Hosting, PostgreSQL Operations & Desktop Packaging
- **Current Specification:** `Details.md` Sec 9, 15, 16 state production hosting, managed vs self-hosted PostgreSQL, desktop packaging/PWA for Angular, and operating costs remain unvalidated.
- **Why It Matters:** Directly impacts recurring NPR operating budget, TLS/WebSocket reliability for SignalR, and backup automation.
- **Available Options:** (1) Managed cloud PaaS + Managed PostgreSQL; (2) Single/multi-node VPS with Docker + automated off-site pg_dump/WAL backups; (3) Browser-only Angular vs PWA/packaged desktop shell.
- **Recommended Default (`PROPOSED`):** Browser-first Angular (PWA optional later) and cost-conscious VPS or managed container host evaluated against pilot budget.
- **Risks & Trade-offs:** Self-managed PostgreSQL on a VPS lowers monthly cost for NPR 999–2,499 SaaS tiers, but shifts backup, patching, and uptime responsibility onto the team.
- **Status:** `OPEN`

### `OD-12` — Ownership, IP, Commercial Pricing & Revenue Sharing
- **Current Specification:** `Details.md` Sec 16 lists illustrative NPR plans (Basic 999, Standard 2,499, Premium 4,999+, Enterprise Custom) and flags ownership/IP, revenue sharing, and pricing validation as `OPEN`.
- **Why It Matters:** Determines legal commercialization rights, team equity/revenue splits, and sustainable SaaS unit economics in Nepal.
- **Available Options:** Formalize founder IP/revenue-sharing agreement and validate B2B pricing via pilot organization interviews.
- **Recommended Default:** None — requires team and stakeholder commercial agreement.
- **Risks & Trade-offs:** Building commercial billing before validating willingness to pay risks wasted effort (billing is already `DEFERRED` from MVP).
- **Status:** `OPEN`

---

## 3. Architecture Decision Records (`PROPOSED` — Pending Team Approval)

| ADR ID | Decision Title | Proposed Choice & Context | Key Consequences | Status |
|---|---|---|---|---|
| **`ADR-001`** | Modular Monolith with Clean Architecture over Microservices | Single `.NET 10` ASP.NET Core host with 4 Clean Architecture projects (`Api`, `Application`, `Domain`, `Infrastructure`) + `Tests`. | Enables single-transaction ACID consistency across tokens, counters, and outbox; avoids distributed-system overhead in MVP. | `PROPOSED` |
| **`ADR-002`** | PostgreSQL + EF Core (Npgsql) Replacing SQL Server | Replace early `Microsoft.EntityFrameworkCore.SqlServer` scaffold with PostgreSQL + `Npgsql`. | Unlocks partial unique indexes, `FOR UPDATE SKIP LOCKED`, optional RLS, and zero DB licensing costs. | `PROPOSED` |
| **`ADR-003`** | Shared Database Multi-Tenancy (Recommended Default) | Single `smartqueue` DB with global customer identity, EF Core query filters, composite FKs, and RLS defense in depth. | Lowest MVP cost and simplest migrations; requires strict isolation tests (`TC-07`). Subject to `OD-01`. | `PROPOSED` |
| **`ADR-004`** | Rotating Dynamic QR (30s) + Single-Use Join Sessions (60s) | Decouple public display QR from customer-bound single-use `QueueJoinSessions`. | Allows concurrent customer scans without invalidating in-flight confirmations; mitigates old screenshot reuse (live sharing limitation acknowledged). | `PROPOSED` |
| **`ADR-005`** | Authoritative Server State + SignalR + REST Reconnect Sync | Commit PostgreSQL first, then emit SignalR events with monotonic `revision`; reconnect triggers REST snapshot. | Prevents phantom updates and stale out-of-order UI state on flaky mobile networks. | `PROPOSED` |
| **`ADR-006`** | Transactional Outbox + `.NET BackgroundService` for FCM | Persist `OutboxMessages` inside queue transactions; worker handles threshold crossings, dedup, backoff retries, and dead-token cleanup. | Guarantees notifications survive API restarts without requiring an external message broker in MVP. | `PROPOSED` |
| **`ADR-007`** | Native Android (Java + XML) & Single Angular Web App | Keep native Android for customers; build one desktop-oriented Angular app for staff, admins, and public displays. | Leverages existing Android CameraX/ML Kit scaffold and avoids desktop software installs at pilot branches. | `PROPOSED` |

---

## 4. Source & Codebase Inconsistencies Register

The following **verified discrepancies** were identified between `docs/Details.md` (V2.0) and the existing repository (`Backend/` and `Android/`), and must be resolved during Phases 1–4:

| # | Area | `Details.md` V2.0 Specification | Actual Repository Finding (`IMPLEMENTED`) | Required Remediation |
|---|---|---|---|---|
| **1** | **Database Provider** | Sec 10: PostgreSQL + EF Core + Npgsql replaces SQL Server. | `SmartQueue.Infrastructure.csproj` references `Microsoft.EntityFrameworkCore.SqlServer 10.0.0`; `Program.cs` calls `UseSqlServer(...)`. | Swap package and `Program.cs` configuration to `Npgsql.EntityFrameworkCore.PostgreSQL` before creating migrations. |
| **2** | **Entity Coverage** | Sec 11: 22 conceptual entities (`Department`, `Queue`, `Counter`, `QueueJoinSession`, `OutboxMessages`, etc.). | `SmartQueue.Domain/Entities/` has only 8 early entities; `SmartQueueDbContext` has zero `DbSet`s and zero migrations. | Implement full approved schema in `Domain` & `Infrastructure` after resolving `OD-01` & `OD-04`. |
| **3** | **Token Status Enum** | Sec 6: `Waiting`, `Called`, `InService`, `Completed`, `Skipped`, `Cancelled`, `Expired`. | `QueueTokenStatus.cs` defines `Serving = 3` (not `InService`) and omits `Expired`. | Align enum naming (`InService`) and add `Expired` per finalized state machine. |
| **4** | **Walk-In & Queue Linkage** | Sec 3, 5, 6: Walk-in tokens have no customer account; tokens belong to `Queue` & optional `Counter`. | `QueueToken.cs` has non-nullable `Guid UserId`, links to `ServiceId` (no `QueueId`), and lacks `OrganizationId` & `CounterId`. | Make `CustomerUserId` nullable and link tokens to `OrganizationId`, `BranchId`, `QueueId`, and nullable `CounterId`. |
| **5** | **QR Model** | Sec 4: 30s expiring QR (`ExpiresAt`) + 60s single-use `QueueJoinSessions`. | `QueueQrCode.cs` has `Code`, `IsActive`, `CreatedAt`, `RevokedAt`—no `ExpiresAt` and no `QueueJoinSession`. | Add `ExpiresAt`, `QueueId`, `OrganizationId`, and `QueueJoinSessions` entity. |
| **6** | **Timezone Placement** | Sec 5: Business date based on *organization* timezone (`Asia/Kathmandu`). | `Branch.cs` stores `TimeZoneId` per branch. | Resolve `OD-04` (recommend branch timezone with org default `'Asia/Kathmandu'`). |
| **7** | **Repo & Project Layout** | Sec 12: Suggests 4 repos (`smartqueue-backend`, `-web`, `-android`, `-docs`) & `SmartQueue.Api`. | Single monorepo (`Android/`, `Backend/`, `docs/`); project named `SmartQueue.API.csproj` (template leftovers: `WeatherForecast.cs`, `Class1.cs`, `SmartQueue.http`). | Confirm monorepo structure in Phase 1 and clean template placeholders during Phase 2. |
| **8** | **Android Auth & Onboarding** | Sec 8 & 16: Login/Registration screen map; phone/OTP auth is `OPEN`. | `SplashActivity` routes straight to local `ProfileActivity` (bypassing `LoginActivity`); `RegisterActivity` assumes OTP (*"OTP integration is next"*). | Align Android auth flow once `OD-02` is decided and `/api/auth/*` contracts are finalized. |

---

## 5. Requirements Traceability Matrix

Every requirement from [01 — Product Requirements](./01-product-requirements.md) connects end-to-end across specification, business rules, technical design, implementation components, and verification tests (`TC-01`–`TC-12` in [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md#22-core-practical-test-cases-tc-01-to-tc-12)):

| Req ID | Source (`Details.md`) | Business Rule / Policy Summary | Technical Docs | Architecture Component(s) | Verification / Test Case | Status |
|---|---|---|---|---|---|---|
| `FR-AUTH-001` | Sec 1, 8, 12 | Universal customer account across organizations (`OD-02` OTP open). | [01](./01-product-requirements.md), [05](./05-api-and-integrations.md) | `Users`, `CustomerProfiles`, `AuthController`, Android Auth UI | Auth integration tests + Pilot criteria #1 | `PROPOSED` / `OPEN` |
| `FR-AUTH-002` | Sec 2, 12, 13 | JWT access + rotating refresh token authentication. | [05](./05-api-and-integrations.md), [06](./06-security-testing-and-deployment.md) | ASP.NET Core Identity, JWT Bearer middleware | Auth & refresh token tests | `PROPOSED` |
| `FR-AUTH-003` | Sec 11, 13 | Scoped RBAC across 7 roles (`PlatformAdmin`..`DisplayClient`). | [04](./04-database-and-multi-tenancy.md), [06](./06-security-testing-and-deployment.md) | `Roles`, `Permissions`, `StaffMemberships`, AuthZ policies | Role/scope unit & `TC-07` tests | `PROPOSED` |
| `FR-AUTH-004` | Sec 10, 12, 13 | Server-side tenant resolution & object-level authorization. | [04](./04-database-and-multi-tenancy.md), [06](./06-security-testing-and-deployment.md) | `ITenantContext`, EF Query Filters, PostgreSQL RLS | `TC-07` (Cross-tenant access) | `PROPOSED` |
| `FR-ORG-001` | Sec 3, 9, 11 | Manage Org -> Branch -> Dept (`OD-04`) -> Service -> Queue -> Counter. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md), [05](./05-api-and-integrations.md) | Admin endpoints, Angular Admin Portal, EF Core entities | Admin CRUD API tests + Pilot #1 | `PROPOSED` |
| `FR-ORG-002` | Sec 5, 7, 9 | Configure prefixes, hours, thresholds, grace periods (`OD-05`). | [01](./01-product-requirements.md), [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | `Services`, `Queues`, Admin config handlers | Config validation tests | `PROPOSED` |
| `FR-ORG-003` | Sec 6, 9, 11 | Manage staff memberships, counter assignments & open/close sessions. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md), [05](./05-api-and-integrations.md) | `CounterAssignments`, `CounterSessions`, `CountersController` | Counter session & concurrency tests | `PROPOSED` |
| `FR-QR-001` | Sec 4 | 30s rotating dynamic QR scoped to org, branch, service, queue. | [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | `QrCredentials`, `GET /services/{id}/qr`, Angular QR Display | `TC-08` (Expired QR) + Pilot #2 | `PROPOSED` |
| `FR-QR-002` | Sec 4 | Server-time QR validation -> 60s single-use customer join session. | [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | `QueueJoinSessions`, `POST /queue-join-sessions` | `TC-08` (Rotation survival & expiry) | `PROPOSED` |
| `FR-QR-003` | Sec 4 | Concurrent customer scans of same QR without mutual invalidation. | [02](./02-domain-and-business-rules.md) | `QrCredentials` (non-consuming scan), `QueueJoinSessions` | Concurrent scan integration test | `PROPOSED` |
| `FR-TOKEN-001` | Sec 5 | Atomic daily sequence per `(Queue, Asia/Kathmandu BusinessDate)` from `001`. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md) | `QueueDailySequences`, `Tokens`, `JoinQueue` handler | `TC-01`, `TC-06` (Rollover) | `PROPOSED` |
| `FR-TOKEN-002` | Sec 5, 11 | One active token per customer per queue + idempotent retry (`OD-03` cross-service open). | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md) | Partial unique index + `Idempotency-Key` check | `TC-02` (Duplicate requests) | `PROPOSED` |
| `FR-TOKEN-003` | Sec 3, 6, 9 | Walk-in token creation sharing same queue, sequence, and FIFO rules. | [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | `CreateWalkInToken`, `Tokens.customer_user_id = NULL` | Walk-in/QR interleaving test + Pilot #3 | `PROPOSED` |
| `FR-TOKEN-004` | Sec 5, 8, 12 | Active token view, eligible cancellation (`OD-07`), cross-org history. | [01](./01-product-requirements.md), [05](./05-api-and-integrations.md) | `GET /tokens/my-active`, `/history`, `POST /cancel` | Customer token lifecycle tests | `PROPOSED` |
| `FR-QUEUE-001` | Sec 6 | Explicit 7-state lifecycle + immutable `TokenStatusHistory`. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md) | `Tokens` domain state methods, `TokenStatusHistory` | `TC-04` (Invalid transitions) | `PROPOSED` |
| `FR-QUEUE-002` | Sec 6 | Atomic multi-counter `Call Next` & `Complete & Next` without collisions. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md) | `FOR UPDATE SKIP LOCKED`, partial unique `counter_id` index | `TC-03` (Simultaneous call-next) | `PROPOSED` |
| `FR-QUEUE-003` | Sec 6 | Staff `Start Service`, `Complete`, `Skip`, and auditable `Recall` (`OD-06`). | [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | Token action endpoints, `AuditLogs` | `TC-04`, `TC-05` (Skip & Recall) | `PROPOSED` |
| `FR-QUEUE-004` | Sec 6, 9 | Queue `Pause` / `Resume` and counter `Open` / `Close`. | [02](./02-domain-and-business-rules.md), [05](./05-api-and-integrations.md) | `Queues.is_paused`, `CounterSessions` | Pause/resume & capacity tests | `PROPOSED` |
| `FR-QUEUE-005` | Sec 7 | Waiting-ahead count from actual eligible `Waiting` tokens ahead. | [02](./02-domain-and-business-rules.md) | Queue position query service | Unit tests (D-025 scenario) | `PROPOSED` |
| `FR-RT-001` | Sec 7 | Post-commit SignalR broadcast of 11 events to authorized groups. | [03](./03-system-architecture.md), [05](./05-api-and-integrations.md) | SignalR Hub, `IRealtimeNotifier` | SignalR group & post-commit tests | `PROPOSED` |
| `FR-RT-002` | Sec 7, 8 | REST snapshot on reconnect + monotonic `revision` stale-event rejection. | [05](./05-api-and-integrations.md) | `Queues.revision`, Android/Angular reconnect reducers | `TC-10` (SignalR reconnect) | `PROPOSED` |
| `FR-NOTIFY-001` | Sec 7, 11, 12 | Android FCM device registration & notification history log. | [04](./04-database-and-multi-tenancy.md), [05](./05-api-and-integrations.md) | `DeviceRegistrations`, `NotificationLogs`, `/devices` | Device CRUD & notification tests | `PROPOSED` |
| `FR-NOTIFY-002` | Sec 7 | Threshold-crossing (`10`, `5`, `2`, `Called`, `Paused`), dedup & urgency priority. | [05](./05-api-and-integrations.md) | Notification evaluator, `NotificationLogs` unique key | Unit & `TC-12` dedup tests | `PROPOSED` |
| `FR-NOTIFY-003` | Sec 5, 7, 11 | Transactional outbox + `BackgroundService` retries & dead-token removal. | [04](./04-database-and-multi-tenancy.md), [05](./05-api-and-integrations.md) | `OutboxMessages`, Outbox Worker, FCM gateway | `TC-09`, `TC-11`, `TC-12` | `PROPOSED` |
| `NFR-SEC-001` | Sec 4, 13 | HTTPS, password hashing, FluentValidation, rate limiting, secret mgmt. | [06](./06-security-testing-and-deployment.md) | API Middleware, Identity, Rate Limiter, Secrets | Security review & rate-limit tests | `PROPOSED` |
| `NFR-SEC-002` | Sec 9, 10, 13 | Multi-tenant isolation, zero PII on public displays, no medical/bank data. | [04](./04-database-and-multi-tenancy.md), [06](./06-security-testing-and-deployment.md) | Query Filters, RLS, Public Display DTOs | `TC-07` & display DTO assertions | `PROPOSED` |
| `NFR-CONC-001` | Sec 5, 6, 15 | Zero duplicate tokens & zero double counter assignments under load. | [04](./04-database-and-multi-tenancy.md), [06](./06-security-testing-and-deployment.md) | PostgreSQL row locks & partial unique indexes | `TC-01`, `TC-03` | `PROPOSED` |
| `NFR-CONC-002` | Sec 5, 11, 15 | At-most-once join session consumption & idempotent retries. | [02](./02-domain-and-business-rules.md), [04](./04-database-and-multi-tenancy.md) | `QueueJoinSessions.consumed_at`, `idempotency_key` index | `TC-02` | `PROPOSED` |
| `NFR-REL-001` | Sec 2, 5, 7, 14 | PostgreSQL single source of truth; state & outbox survive restarts. | [03](./03-system-architecture.md), [06](./06-security-testing-and-deployment.md) | ACID TXs, `OutboxMessages`, `BackgroundService` | `TC-09` (Backend restart) | `PROPOSED` |
| `NFR-REL-002` | Sec 14, 15 | Automated `xUnit` + `Testcontainers` suite + backup/restore drills. | [06](./06-security-testing-and-deployment.md) | `SmartQueue.Tests`, `pg_dump`/WAL restore | CI suite + Phase 7 restore drill | `PROPOSED` |
| `NFR-USA-001` | Sec 7, 8 | Android QR expiry, permission, offline & push caveat recovery UX. | [01](./01-product-requirements.md), [03](./03-system-architecture.md) | Android UI & error handlers | Android integration + Pilot E2E | `PROPOSED` |
| `NFR-USA-002` | Sec 9 | Angular staff double-submit prevention & actionable error states. | [01](./01-product-requirements.md), [03](./03-system-architecture.md) | Angular Staff Dashboard + `Idempotency-Key` | Angular tests + Pilot usability | `PROPOSED` |

---

## Related Documentation

- [Documentation Index](./README.md)
- [01 — Product Requirements](./01-product-requirements.md) — Requirements source definitions and pilot criteria
- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — Operational rules affected by `OD-03`–`OD-09`
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — Tenancy (`OD-01`) and schema (`OD-04`) decisions
- [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md) — `TC-01`–`TC-12` specifications and hosting (`OD-11`)
