# 03 — System Architecture

> **Document Purpose:** Define the overall technical architecture for SmartQueue across Android, Angular, ASP.NET Core (.NET 10), PostgreSQL, SignalR, and Firebase Cloud Messaging, following Clean Architecture in a Modular Monolith (`PROPOSED`), while accurately documenting the existing repository baseline (`IMPLEMENTED`).  
> **Primary Source:** [Details.md](./Details.md) Sections 2 and 8–12.

---

## 1. Architecture Overview & Core Principles

SmartQueue is a **client–server, backend-authoritative platform** (`PROPOSED`):

1. **Authoritative Backend & Database:** All client applications (Android and Angular) communicate exclusively with the ASP.NET Core Web API. Clients **never** connect directly to PostgreSQL and **never** allocate or increment token numbers.
2. **PostgreSQL as Single Source of Truth:** Every token creation, state change, counter assignment, and outbox event is committed atomically in PostgreSQL.
3. **Post-Commit Real-Time & Push Dispatch:** The backend publishes SignalR events and schedules FCM push dispatches **only after** the database transaction commits, preventing phantom updates on rollbacks.
4. **Modular Monolith MVP:** The backend runs as a single deployable ASP.NET Core service organized into strict internal modules and Clean Architecture layers (`PROPOSED`).

### 1.1 Overall System Architecture Diagram (`PROPOSED`)

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        ANDROID["Android App (Java + XML) - Customers"]
        ANG_STAFF["Angular Portal - Staff & Admins"]
        ANG_DISP["Angular Public Displays - QR & Live Tokens"]
    end

    subgraph Backend["ASP.NET Core Web API (.NET 10 Modular Monolith)"]
        API["API Layer: REST Controllers, SignalR Hubs, Middleware"]
        APP["Application Layer: Use Cases, FluentValidation, DTOs"]
        DOM["Domain Layer: Entities, Lifecycle Rules, Invariants"]
        INFRA["Infrastructure Layer: EF Core, Identity/JWT, Tenancy, SignalR, FCM"]
        WORKER["BackgroundService: Outbox Dispatcher & Maintenance"]
    end

    subgraph DataAndExternal["Persistence & External Messaging"]
        PG[("PostgreSQL (Npgsql) - Authoritative State & Outbox")]
        FCM["Firebase Cloud Messaging (FCM)"]
    end

    ANDROID -- "HTTPS REST (Auth, Join, Sync)" --> API
    ANDROID -. "WSS SignalR (Foreground Live Updates)" .-> API
    ANG_STAFF -- "HTTPS REST (Staff Actions, Walk-In, Admin)" --> API
    ANG_STAFF -. "WSS SignalR (Live Queue Board)" .-> API
    ANG_DISP -- "HTTPS REST (QR & Initial State)" --> API
    ANG_DISP -. "WSS SignalR (Now Serving Board)" .-> API

    API --> APP
    APP --> DOM
    API --> INFRA
    INFRA --> APP
    INFRA --> DOM

    INFRA -- "ACID Transactions & Locking" --> PG
    WORKER -- "Poll Outbox (FOR UPDATE SKIP LOCKED)" --> PG
    WORKER -- "Send Push Notifications" --> FCM
    FCM -. "Background Push Alerts" .-> ANDROID
```

---

## 2. Current Codebase vs Target Architecture

The repository is a **single monorepo** (`Android/`, `Backend/`, `docs/`) rather than the four separate repositories suggested in `Details.md` Section 12. Current implementation status is early-stage:

| Component | Target Architecture (`PROPOSED`) | Current Repository State (`IMPLEMENTED`) | Gap Summary |
|---|---|---|---|
| **Backend Solution** | `.NET 10` Clean Architecture Modular Monolith with 5 projects including `SmartQueue.Tests` | `Backend/SmartQueue/SmartQueue.slnx` with 4 projects (`SmartQueue.API`, `.Application`, `.Domain`, `.Infrastructure`) | Missing `SmartQueue.Tests`; `Application` contains only `Class1.cs`; `API` contains only `HealthController.cs` and template `WeatherForecast.cs`. |
| **Database Provider** | PostgreSQL + `Npgsql.EntityFrameworkCore.PostgreSQL` | `Microsoft.EntityFrameworkCore.SqlServer 10.0.0` + `UseSqlServer(...)` in `Program.cs` | Must migrate provider packages and `Program.cs` to PostgreSQL/Npgsql before creating migrations. |
| **Domain & Persistence** | 22-entity conceptual schema, `DbSet` configurations, migrations, multi-tenant filters | 8 early entity classes + `QueueTokenStatus` enum; empty `SmartQueueDbContext` (no `DbSet`s or migrations) | Missing 14 entities (`Department`, `Queue`, `Counter`, `QueueJoinSession`, `OutboxMessages`, etc.) and lifecycle rules. |
| **Android App** | Java + XML app with Auth, CameraX/ML Kit QR scan, Service Confirm, Digital Token, SignalR, FCM | Java 11 + XML (`com.sanjay.smartqueue`) with local `ProfileManager`, `SplashActivity`, `MainActivity`, `LoginActivity`, `RegisterActivity`, CameraX+ML Kit `ScannerActivity` | No network stack (Retrofit/OkHttp), no `INTERNET` permission, no SignalR client, no FCM SDK, no confirm/token/history screens. |
| **Angular Web App** | Single Angular desktop-oriented web app (Staff, Admin, QR Display, Live Token Display) | Not present in repository | Entire Angular frontend remains to be created (`PROPOSED`). |

---

## 3. Client Architectures

### 3.1 Android Customer Application (Java + XML)

- **Target Architecture (`PROPOSED`):**
  - **UI Layer:** Activities/Fragments with XML layouts covering Splash/Auth, Home/Active Tokens, CameraX + ML Kit QR Scanner, Service Confirmation, Digital Token Card, Notifications, Token History, and Profile.
  - **Networking & Real-Time:** Authenticated HTTPS REST client for login, QR session creation, token joining, cancellation, history, and reconnect snapshots; SignalR Java client for foreground real-time updates; Firebase Messaging service for background/killed-state push alerts.
  - **Resilience & UX:** Handles expired QR codes, duplicate-tap protection via idempotency keys, camera/notification permission recovery prompts, and REST state resynchronization whenever the app resumes or SignalR reconnects.
- **Current Scaffold (`IMPLEMENTED`):**
  - `Android/SmartQueue` (`minSdk 24`, `compileSdk/targetSdk 37`, Java 11) integrates CameraX `1.7.0` and ML Kit `barcode-scanning:17.3.0` in `ScannerActivity.java` (currently displaying the raw QR string in an `AlertDialog`) and stores profile fields locally in `SharedPreferences` via `ProfileManager.java`.

### 3.2 Angular Staff, Admin & Public Display Application (`PROPOSED`)

- **Unified Codebase:** One Angular application deployed in a desktop browser (`PROPOSED`), avoiding per-workstation desktop installers (`Details.md` Sec 9). PWA or desktop wrapper packaging (e.g., Electron/Tauri) is `OPEN` / post-MVP.
- **Logical Route Areas:**
  1. **Staff Counter Workspace (`/staff`):** Counter selection/open/close, current token card, `Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`, walk-in issuance, and inline queue metrics.
  2. **Organization & Branch Admin (`/admin`):** Managing branches, departments, services, queues, counters, staff role memberships, notification thresholds, grace periods, and display client credentials.
  3. **Public Displays (`/display/qr/:serviceId`, `/display/board/:branchId`):** Kiosk-friendly full-screen views for rotating dynamic QR codes (with 30s countdown) and live now-serving boards (strictly zero PII).
- **Double-Submission Guard:** UI disables action buttons while requests are in flight and sends idempotency keys on token/call-next mutations.

---

## 4. ASP.NET Core Backend Architecture (`PROPOSED`)

### 4.1 Clean Architecture & Dependency Direction

Dependencies point strictly **inward** toward `SmartQueue.Domain`:

```mermaid
flowchart TB
    API["SmartQueue.Api (Controllers, SignalR Hubs, Middleware, DI Composition)"]
    APP["SmartQueue.Application (Use Cases, Interfaces, DTOs, Validators)"]
    DOM["SmartQueue.Domain (Entities, Value Objects, State Rules, Domain Exceptions)"]
    INFRA["SmartQueue.Infrastructure (EF Core + Npgsql, Identity/JWT, Tenancy, SignalR Publisher, FCM, BackgroundService)"]
    TESTS["SmartQueue.Tests (xUnit + Testcontainers + Integration Tests)"]

    API --> APP
    API --> INFRA
    INFRA --> APP
    INFRA --> DOM
    APP --> DOM
    TESTS --> API
    TESTS --> APP
    TESTS --> DOM
    TESTS --> INFRA
```

> **Note on `SmartQueue.API` -> `SmartQueue.Infrastructure` reference:** The existing `SmartQueue.API.csproj` (`IMPLEMENTED`) references both `Application` and `Infrastructure` solely so `Program.cs` acts as the Dependency Injection composition root. Controllers and SignalR hubs must depend only on `Application` interfaces/handlers—never directly on `SmartQueueDbContext`.

### 4.2 Proposed Project & Layer Responsibilities

| Project | Proposed Folder (`Backend/SmartQueue/`) | Core Responsibilities (`PROPOSED`) |
|---|---|---|
| **`SmartQueue.Domain`** | `SmartQueue.Domain` (`IMPLEMENTED` scaffold) | Enterprise-wide domain entities, enums, value objects, state-transition guards (e.g., `QueueToken` lifecycle methods), domain invariants, and domain events. **Zero dependencies** on EF Core, ASP.NET Core, or external libraries. |
| **`SmartQueue.Application`** | `SmartQueue.Application` (`IMPLEMENTED` empty scaffold) | Application use cases/handlers (`JoinQueue`, `CallNextToken`, etc.), request/response DTOs, `FluentValidation` validators, abstraction interfaces (`IApplicationDbContext`, `ITenantContext`, `IRealtimeNotifier`, `IPushNotificationSender`, `IDateTimeProvider`), and transaction boundaries. |
| **`SmartQueue.Infrastructure`** | `SmartQueue.Infrastructure` (`IMPLEMENTED` scaffold) | PostgreSQL persistence via EF Core + Npgsql, entity configurations & migrations, global tenant query filters / RLS session binding, ASP.NET Core Identity & JWT token service, SignalR `IRealtimeNotifier` implementation, FCM HTTP v1 / Admin SDK adapter, `Serilog` sinks, and `.NET BackgroundService` workers. |
| **`SmartQueue.Api`** | `SmartQueue` (`SmartQueue.API.csproj`, `IMPLEMENTED` scaffold) | REST controllers, SignalR hubs, authentication/authorization policies, tenant resolution middleware, global exception-to-ProblemDetails middleware, rate limiting, OpenAPI generation, and DI registration (`Program.cs`). |
| **`SmartQueue.Tests`** | *Not yet created* (`PROPOSED`) | Unit tests (domain state machine, waiting position math), API integration tests (`WebApplicationFactory`), and PostgreSQL concurrency/isolation tests via `Testcontainers`. |

### 4.3 Modular Monolith vs Microservices

SmartQueue adopts a **Modular Monolith** inside one ASP.NET Core host (`PROPOSED`):

- **Internal Logical Modules:**
  - *Identity & Access Module:* Users, registration/login, JWT/refresh tokens, scoped staff roles.
  - *Organization & Configuration Module:* Organizations, branches, departments, services, queues, counters, displays.
  - *QR & Joining Module:* Rotating QR generation, validation, single-use join sessions.
  - *Queue Engine Module:* Daily sequence allocation, walk-ins, multi-counter `Call Next`, lifecycle transitions, waiting-position calculation.
  - *Real-Time & Notifications Module:* SignalR broadcasting, threshold evaluation, outbox persistence, FCM worker, audit logs.
- **Why Not Microservices for MVP (`DEFERRED`):**
  1. **Transactional Atomicity:** `JoinQueue` and `CompleteAndNext` require single-transaction consistency across join sessions, daily counters, tokens, history, and outbox rows. Splitting into microservices would require distributed sagas/two-phase commits with high complexity and failure modes.
  2. **Operational Simplicity:** An early pilot in Nepal with a small engineering team benefits from one deployable artifact, one PostgreSQL database (`PROPOSED`), straightforward Docker local dev, and direct in-process debugging.
  3. **Future Extraction Path:** Keeping Clean Architecture module boundaries via Application interfaces preserves the option to extract high-throughput notification workers or analytics later if scale demands it.

### 4.4 Backend Component Walkthrough

#### Controllers & Middleware (`SmartQueue.Api`)
- **Middleware Pipeline Order (`PROPOSED`):**
  1. Correlation ID & Serilog request logging
  2. Global exception handler (maps domain/validation/concurrency exceptions to RFC 7807 `ProblemDetails`)
  3. HTTPS redirection & security headers
  4. Rate limiting (stricter limits on `/auth/*`, `/qr`, `/queue-join-sessions`)
  5. Authentication (JWT Bearer validation)
  6. Server-side Tenant Context resolution middleware
  7. Authorization (role & scoped policy enforcement)
  8. Endpoint execution (Controllers + SignalR Hubs)

#### Application Use Cases (`SmartQueue.Application`) — Concrete SmartQueue Examples

| Use Case (`PROPOSED`) | Trigger | Core Execution Steps |
|---|---|---|
| **`JoinQueue`** | Customer confirms on Android (`POST /api/tokens`) | Validate customer JWT + `QueueJoinSession` (owned by customer, unconsumed, unexpired) + queue open; check `Idempotency-Key` and active-token uniqueness; lock/increment `QueueDailySequences` for `(QueueId, Asia/Kathmandu BusinessDate)`; insert `Tokens` (`Waiting`), `TokenStatusHistory`, `OutboxMessages` (threshold evaluation), and mark session consumed in one PostgreSQL transaction; post-commit emit SignalR `TokenCreated` & `QueueUpdated`. |
| **`CreateWalkInToken`** | Receptionist issues physical token (`POST /api/queues/{queueId}/walk-in-tokens`) | Verify `Receptionist`/`Admin` branch scope; validate queue availability; allocate next number from the exact same `QueueDailySequences`; insert `Tokens` (`CustomerUserId = null`, optional walk-in label), `TokenStatusHistory`, `AuditLogs`, and `OutboxMessages`; post-commit emit SignalR `TokenCreated` & `QueueUpdated`. |
| **`CallNextToken`** | Counter staff clicks `Call Next` (`POST /api/counters/{counterId}/call-next`) | Verify staff authorization & open `CounterSession` with no active `Called`/`InService` token at this counter; verify queue not paused; execute `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1` on lowest `SequenceNumber` `Waiting` token; update `Status = Called`, `CounterId`, `CalledAt`; write `TokenStatusHistory`, `AuditLogs`, and `OutboxMessages` (for `TokenCalled` + threshold shifts on remaining tokens); post-commit emit SignalR `TokenCalled` & `QueueUpdated`. |
| **`StartService`** | Staff confirms customer at counter (`POST /api/tokens/{tokenId}/start`) | Verify token is `Called` and assigned to caller's authorized counter; transition `Called -> InService`; record `ServiceStartedAt`, `TokenStatusHistory`, `AuditLogs`; post-commit emit SignalR `ServiceStarted` & `QueueUpdated`. |
| **`CompleteToken`** | Staff finishes service (`POST /api/tokens/{tokenId}/complete`) | Verify token is `InService` at caller's counter; transition `InService -> Completed`; record `CompletedAt`, `TokenStatusHistory`, `AuditLogs`; post-commit emit SignalR `TokenCompleted` & `QueueUpdated`. (`CompleteAndNext` chains `CompleteToken` + `CallNextToken` in a single DB transaction.) |
| **`SkipToken`** | Staff marks absent customer after grace period (`POST /api/tokens/{tokenId}/skip`) | Verify token is `Called` at caller's counter and grace period (`OPEN`) elapsed; transition `Called -> Skipped`; clear active counter assignment; write `TokenStatusHistory`, `AuditLogs`, `OutboxMessages`; post-commit emit SignalR `TokenSkipped` & `QueueUpdated`. |

#### SignalR Hubs (`SmartQueue.Api` + `SmartQueue.Infrastructure`)
- Exposed at a secured hub endpoint (e.g., `/hubs/queue`, `PROPOSED`).
- On `OnConnectedAsync`, the server inspects authenticated JWT claims and `StaffMemberships` / active `Tokens` / `DisplayClient` scope to assign the connection strictly to authorized SignalR groups—clients never self-subscribe to arbitrary tenant groups.

#### Background Workers (`SmartQueue.Infrastructure`)
Executed via `.NET BackgroundService` (`PROPOSED`):
1. **Outbox Notification Worker:** Polls pending `OutboxMessages` (`FOR UPDATE SKIP LOCKED`), evaluates deduplicated FCM threshold/call alerts, sends via FCM, logs attempts in `NotificationLogs`, retries transient errors with exponential backoff, and deactivates invalid device tokens.
2. **Maintenance & Rollover Worker (`PROPOSED` / `OPEN` rules):** Cleans up expired `QueueJoinSessions` / `QrCredentials`, enforces `OPEN` end-of-day closing/expiry policy in `Asia/Kathmandu` timezone, and archives/prunes expired idempotency keys.

#### Dependency Injection (`SmartQueue.Api/Program.cs`)
- `AddApplication()`: Registers use-case handlers, FluentValidation validators, and domain services.
- `AddInfrastructure(configuration)`: Registers `Npgsql` `SmartQueueDbContext`, ASP.NET Core Identity, JWT bearer auth, `ITenantContext` (scoped per HTTP/Hub request), SignalR publisher, FCM client, and `BackgroundService` hosts.

---

## 5. PostgreSQL's Authoritative Responsibility

PostgreSQL is not merely passive storage; it is the **concurrency and consistency backbone** (`PROPOSED`):

- **Atomic Sequence Allocation:** Prevents duplicate token numbers under simultaneous joins using single-statement atomic `UPSERT` / row locking on `QueueDailySequences`.
- **Conflict-Free Multi-Counter Dispatch:** Prevents two counters from grabbing the same customer token using `FOR UPDATE SKIP LOCKED`.
- **Invariant Enforcement:** Unique constraints and partial unique indexes enforce business invariants even if application validation races occur.
- **Transactional Outbox:** Guarantees zero lost notification events on backend crashes or restarts.

---

## 6. Technology Stack & Architectural Trade-offs

### 6.1 Technology Selection Summary

| Layer | Technology | Rationale | Current Status |
|---|---|---|---|
| **Customer Mobile** | Android (Java + XML) | Broadest smartphone reach in Nepal; direct CameraX + ML Kit QR performance; existing team familiarity. | `IMPLEMENTED` (UI & CameraX/ML Kit scaffold) |
| **Staff / Admin / Display** | Angular (Desktop Browser) | Single web codebase for staff, admins, and TV/monitor displays; zero desktop install friction. | `PROPOSED` |
| **Backend Framework** | ASP.NET Core Web API (.NET 10) | Strong typing, high throughput, built-in DI, OpenAPI, SignalR, `BackgroundService`, and Identity support. | `IMPLEMENTED` (`HealthController` + `net10.0` solution) |
| **Database & ORM** | PostgreSQL + EF Core + Npgsql | ACID transactions, partial unique indexes, `SKIP LOCKED`, RLS capability, zero licensing cost. | `PROPOSED` (Current code uses `SqlServer` 10.0.0 — needs migration) |
| **Auth & Validation** | ASP.NET Core Identity + JWT; FluentValidation | Standardized user/password security, stateless API scaling, declarative DTO validation. | `PROPOSED` |
| **Real-Time & Push** | SignalR; Firebase Cloud Messaging | Native ASP.NET Core real-time hubs with group routing; reliable mobile background alerts. | `PROPOSED` |
| **Observability & Jobs** | Serilog; `.NET BackgroundService`; OpenAPI | Structured JSON logging, built-in hosted workers, contract-first client generation. | `PROPOSED` (`AddOpenApi` `IMPLEMENTED`) |
| **Testing & DevOps** | xUnit + Testcontainers; Docker; Git/GitHub | Real PostgreSQL concurrency/isolation tests in CI; reproducible local environments. | `PROPOSED` (Git/GitHub `IMPLEMENTED`) |

### 6.2 Key Architectural Trade-offs

| Decision | Chosen Approach (`PROPOSED`) | Alternative Rejected for MVP | Trade-off & Mitigation |
|---|---|---|---|
| **Backend Style** | Modular Monolith | Microservices | Trades independent service scaling for transactional simplicity and fast iteration; Clean Architecture boundaries allow future extraction. |
| **Multi-Tenancy** | Shared PostgreSQL DB (`PROPOSED`) | Database per organization (`OPEN`) | Lower cost and simpler migrations for pilot; relies on strict tenant filters, composite FKs, and optional RLS rather than physical DB separation. |
| **Async Messaging** | PostgreSQL Transactional Outbox + `BackgroundService` | RabbitMQ / Kafka / Azure Service Bus | Avoids operating an extra broker in MVP while preserving at-least-once delivery; throughput suffices for pilot scale. |
| **Customer Client** | Native Android (Java + XML) | Cross-platform / Mobile Web only | Delays iOS (`DEFERRED`) and requires walk-in parity for non-Android visitors, but delivers reliable CameraX scanning and FCM integration. |
| **Real-Time Sync** | SignalR push + REST reconnect snapshot | Short polling or SignalR-only | Eliminates polling waste and handles dropped WebSocket frames cleanly via revision checks + REST recovery. |

---

## Related Documentation

- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — Business workflows and state transitions implemented by these layers
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — 22-entity conceptual schema, RLS, and PostgreSQL concurrency SQL
- [05 — API & Integrations](./05-api-and-integrations.md) — REST contracts, SignalR groups/events, and Outbox/FCM pipeline
- [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md) — Security controls, Testcontainers tests, and Docker/operations
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — ADRs and SQL Server -> PostgreSQL remediation tracking
