# 08 — Team Implementation Guide (3-Developer Parallel Roadmap)

> **Document Purpose:** Provide a practical, step-by-step execution playbook for a three-person team (**Person 1 – Android**, **Person 2 – Backend**, **Person 3 – Angular Frontend**) to build, integrate, test, and pilot-deploy SmartQueue in parallel without duplicated effort or contract conflicts.  
> **Primary Sources:** [Details.md](./Details.md) V2.0 and technical specifications [01](./01-product-requirements.md) through [07](./07-roadmap-and-open-decisions.md).  
> **Status Legend:** `IMPLEMENTED` (verified in repo) | `PROPOSED` (planned baseline, pending approval) | `OPEN` (unresolved decision gating implementation) | `DEFERRED` (out of MVP scope).

---

## Starting Repository Baseline (`IMPLEMENTED` vs Missing)

Before writing code, all three developers must align on what already exists in the monorepo (`main` branch):

| Developer Track | Verified `IMPLEMENTED` Starting State | Remaining MVP Scope (`PROPOSED` / `OPEN`) |
|---|---|---|
| **Person 1 — Android** (`Android/SmartQueue/`) | Native Java 11 + XML (`com.sanjay.smartqueue`, `minSdk 24`). CameraX `1.7.0` + ML Kit `17.3.0` QR scanner (`ScannerActivity` shows raw string in `AlertDialog`); local `SharedPreferences` profile (`ProfileActivity` + `ProfileManager`); local-only `LoginActivity`, `RegisterActivity`, `SplashActivity` (skips `LoginActivity`), `MainActivity`. Only `CAMERA` permission declared. | Add `INTERNET`/`POST_NOTIFICATIONS`, REST HTTP client + JWT refresh, real auth (`OD-02`), QR session confirmation screen, digital token card, SignalR foreground sync, FCM background alerts, active tokens/history, edge-case recovery. |
| **Person 2 — Backend** (`Backend/SmartQueue/`) | `.NET 10` solution `SmartQueue.slnx` with 4 projects (`SmartQueue.API`, `.Application`, `.Domain`, `.Infrastructure`); working `GET /api/health`; `AddOpenApi()`; empty `SmartQueueDbContext`; 8 early entities + `QueueTokenStatus` (`Serving=3`, no `Expired`, non-nullable `QueueToken.UserId`, `QueueQrCode` without `ExpiresAt`); **currently references `SqlServer` (`UseSqlServer`)**; template leftovers (`WeatherForecast.cs`, `Class1.cs`, `SmartQueue.http`). | Resolve `OD-01`/`OD-04`; switch to PostgreSQL + `Npgsql`; add `SmartQueue.Tests`; implement 22-entity schema & migrations, Identity/JWT/RBAC, multi-tenancy, QR/join sessions, atomic token engine, multi-counter `SKIP LOCKED`, SignalR hub, Outbox worker + FCM, and `TC-01`–`TC-12`. |
| **Person 3 — Angular Frontend** (*Not yet created*) | No Angular directory exists in the repository; `.gitignore` currently covers only Android and `.NET`. | Initialize Angular desktop-oriented workspace (`Web/` or `Frontend/` — `OPEN` repo layout confirmation), update `.gitignore`, build Auth shell, Org/Branch Admin portal, Staff Counter Workspace, Walk-in issuance, Rotating QR Display, Zero-PII Live Token Display, and SignalR sync. |

> **Critical Pre-Code Gate:** Per [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md), **Phase 1 must close `OD-01`–`OD-12` and freeze OpenAPI/SignalR DTOs** before database migrations (`B2`) or production client auth/lifecycle wiring (`A2`–`A7`, `F2`–`F7`) proceed.

---

## 1. Overall Implementation Strategy & Development Phases

### 1.1 Contract-First Parallel Strategy (`PROPOSED`)

To prevent Person 1 (Android) and Person 3 (Angular) from stalling while Person 2 (Backend) builds PostgreSQL persistence and concurrency locks:

1. **Freeze Contracts First (Phase 1):** All three developers review and agree on the exact REST DTOs, RFC 7807 `ProblemDetails` error codes, `Idempotency-Key` headers, and 11 SignalR event payloads from [05 — API & Integrations](./05-api-and-integrations.md) before feature coding starts.
2. **Stub Early, Swap Seamlessly (Phases 2–3):**
   - Person 1 builds Android UI flows behind a repository/API interface backed initially by local JSON fixtures / MockWebServer.
   - Person 3 builds Angular Admin, Staff, and Display components behind typed Angular services backed initially by `HttpInterceptor` mocks or a mock OpenAPI server.
   - Person 2 builds the real PostgreSQL schema, concurrency engine, and `Testcontainers` suite (`xUnit`), exposing live Swagger/OpenAPI + Docker Compose PostgreSQL for local integration.
3. **Integrate Incrementally by Checkpoint (`IC-1`–`IC-6`):** Wire real endpoints feature-by-feature (Auth -> REST Queue Loop -> SignalR -> FCM Outbox) rather than saving integration for the end.

### 1.2 Alignment with the 8 Delivery Phases (`PROPOSED`)

| Phase | Core Focus | Person 1 (Android) | Person 2 (Backend) | Person 3 (Angular) | Gate / Checkpoint |
|---|---|---|---|---|---|
| **1. Product Validation** | Close `OD-01`–`OD-12`, freeze ERD & API/SignalR contracts | Audit existing screens vs `01` & `05`; define Android mock DTO models | Finalize 22-entity ERD, OpenAPI YAML/JSON & SignalR event schemas | Scaffold design wireframes for Staff, Admin & Displays; confirm `.gitignore`/monorepo | **`IC-1`** |
| **2. Backend Foundation** | DB migration, Auth, RBAC & Tenant Hierarchy | Network stack (`A1`), Auth & Splash/Login/Register against stubs (`A2`) | Docker PostgreSQL + `Npgsql` switch (`B1`), 22-entity migrations (`B2`), Identity/JWT (`B3`), Org Admin APIs (`B4`) | Angular workspace setup (`F1`), Login/Role Shell (`F2`), Org/Branch Admin UI (`F3`) | **`IC-2`** |
| **3. Queue Engine** | Backend concurrency + Client UI screens | Service Confirm & Digital Token UI (`A3`–`A4`), Active/History UI (`A5`) using mocks | Dynamic QR & Join Sessions (`B5`), Atomic Token & Walk-in Engine (`B6`), Lifecycle & Multi-Counter (`B7`) | Staff Counter Workspace (`F4`), Walk-In UI (`F5`), QR & Live Display UIs (`F6`) using mocks | Internal module tests |
| **4. Client–Backend REST Integration** | Replace client stubs with live `.NET 10` REST APIs | Wire real `/auth`, `/queue-join-sessions`, `/tokens`, `/cancel`, `/history` | Support contract fixes, seed pilot test data, run API integration tests | Wire real `/admin/*`, `/services/{id}/qr`, `/queues/*`, `/counters/*`, `/tokens/*` | **`IC-3`** |
| **5. Real-Time Synchronization** | Live SignalR updates & reconnect recovery | Integrate SignalR Java client + REST reconnect & `revision` guard (`A6`) | Implement `/hubs/queue`, server-authorized groups & post-commit 11 events (`B8`) | Integrate `@microsoft/signalr` across Staff, QR & Live Token displays + `revision` guard (`F7`) | **`IC-4`** |
| **6. Notifications** | Durable background push alerts | Integrate Firebase Android SDK, `/devices`, `POST_NOTIFICATIONS`, `/notifications` (`A7`) | Implement Outbox `BackgroundService`, threshold crossings, dedup & FCM (`B9`) | Optional staff/admin operational stats & reconnect resilience polish (`F8`) | **`IC-5`** |
| **7. Verification** | Concurrency, tenancy, failure & E2E verification | UI/Espresso tests, edge-case hardening (`A8`), physical device testing | Execute `TC-01`–`TC-12` (`Testcontainers`), security/rate-limit audit, backup/restore drill | Component/E2E tests, double-submit & zero-PII display audits, long-run kiosk check | **`IC-6`** |
| **8. Pilot Deployment** | Live single-organization pilot in Nepal | Build signed pilot APK; verify on low/mid-range Android devices | Provision hosting/HTTPS/PostgreSQL (`OD-11`), seed pilot org, monitor Serilog | Deploy Angular build; configure branch TV/monitor displays & staff browser shortcuts | **Pilot Go-Live** |

### 1.3 Parallel Execution & Integration Flow (`PROPOSED`)

```mermaid
flowchart LR
    P1["Phase 1: Validation and Contract Freeze (IC-1)"]
    subgraph Track_P2["Person 2: Backend (.NET 10 + PostgreSQL)"]
        B_DB["B1-B4: Npgsql, 22-Entity DB, Auth, Admin APIs"]
        B_ENG["B5-B7: QR, Atomic Tokens, Multi-Counter"]
        B_RT["B8: SignalR Hub"]
        B_FCM["B9: Outbox and FCM"]
    end
    subgraph Track_P1["Person 1: Android (Java + XML)"]
        A_UI["A1-A5: Net Stack, Auth, QR, Token UI (Mocked)"]
        A_INT["Wire Live REST APIs"]
        A_RT["A6: SignalR Sync"]
        A_FCM["A7-A8: FCM and Edge Cases"]
    end
    subgraph Track_P3["Person 3: Angular (Web Portal + Displays)"]
        F_UI["F1-F6: Auth, Admin, Staff, Displays (Mocked)"]
        F_INT["Wire Live REST APIs"]
        F_RT["F7: SignalR Sync"]
        F_POL["F8: Stats and Kiosk Hardening"]
    end
    IC2["IC-2: Auth and Admin Smoke"]
    IC3["IC-3: Full REST Loop"]
    IC4["IC-4: Live SignalR Sync"]
    IC5["IC-5: Physical FCM Push"]
    IC6["IC-6: TC-01 to TC-12 Sign-off"]
    PILOT["Phase 8: Pilot Deployment"]

    P1 --> B_DB
    P1 --> A_UI
    P1 --> F_UI
    B_DB --> IC2
    A_UI --> IC2
    F_UI --> IC2
    IC2 --> B_ENG
    B_ENG --> IC3
    A_UI --> A_INT --> IC3
    F_UI --> F_INT --> IC3
    IC3 --> B_RT --> IC4
    IC3 --> A_RT --> IC4
    IC3 --> F_RT --> IC4
    IC4 --> B_FCM --> IC5
    IC4 --> A_FCM --> IC5
    IC4 --> F_POL --> IC6
    IC5 --> IC6
    IC6 --> PILOT
```

---

## 2. Detailed Team Responsibilities & Ownership Boundaries

| Role | Primary Ownership | Specific Modules & Artifacts | Explicit Boundaries (Does NOT Own) |
|---|---|---|---|
| **Person 1 — Android Developer** | Customer Mobile Experience (`Android/SmartQueue/`) | • `AndroidManifest.xml` permissions (`CAMERA`, `INTERNET`, `POST_NOTIFICATIONS`)<br>• HTTP client, JWT/refresh token interceptor, `Idempotency-Key` generator<br>• Auth screens (`Splash`, `Login`, `Register`) & `Profile`<br>• CameraX + ML Kit QR Scanner wired to `/queue-join-sessions`<br>• Service Confirmation, Digital Token, Active Tokens, Token History, Notifications UI<br>• SignalR foreground client + `revision` guard<br>• Firebase Messaging service & device registration | • Never validates QR signatures locally or computes authoritative queue positions<br>• Never connects directly to PostgreSQL<br>• Never generates token numbers locally |
| **Person 2 — Backend Developer** | Server Authoritative Engine & Data (`Backend/SmartQueue/`) | • `.NET 10` Clean Architecture (`Domain`, `Application`, `Infrastructure`, `API`, `Tests`)<br>• PostgreSQL + EF Core (`Npgsql`), 22-entity schema, migrations, RLS & query filters<br>• Identity, JWT/refresh rotation, 7-role RBAC & tenant middleware<br>• Dynamic QR (`QrCredentials`) & single-use `QueueJoinSessions`<br>• Atomic `QueueDailySequences`, `JoinQueue`, `CreateWalkInToken`, `FOR UPDATE SKIP LOCKED` multi-counter dispatch<br>• SignalR Hub (`/hubs/queue`) & all 11 post-commit events<br>• Outbox `BackgroundService`, threshold evaluator & FCM sender<br>• `xUnit` + `Testcontainers` (`TC-01`–`TC-12`), Serilog, OpenAPI, Docker Compose | • Never modifies Android Java/XML or Angular UI code<br>• Never exposes database credentials, connection strings, or PII on display endpoints |
| **Person 3 — Frontend Developer** | Staff, Admin & Public Displays (Angular workspace — e.g., `Web/` or `Frontend/`) | • Angular project bootstrap, routing, JWT/refresh interceptor, role/branch guards<br>• Org & Branch Admin console (branches, departments, services, queues, counters, staff, thresholds, grace periods)<br>• Staff Counter Dashboard (`Open`/`Close`, `Call Next`, `Start`, `Complete`, `Complete & Next`, `Skip`, `Recall`, `Pause`/`Resume`, double-submit locks)<br>• Receptionist Walk-In Token issuance + optional thermal print CSS (`OD-10`)<br>• Public Dynamic QR Display (`/display/qr/:serviceId`) with 30s countdown<br>• Public Live Token Display (`/display/board/:branchId`) with **zero PII**<br>• Angular SignalR service + REST reconnect + `revision` guard | • Never calculates token sequences or overrides state transitions locally<br>• Never displays customer names, phone numbers, or medical/bank info on public displays<br>• Never alters backend API DTOs unilaterally |

---

## 3. Module-Wise Implementation Steps (In Correct Order)

### 3.1 Track A — Person 2 (Backend Developer: `B1` through `B9`)

Execute strictly in sequence because later backend modules depend on database invariants and tenant middleware:

1. **`B1` — Pre-Implementation Cleanup & PostgreSQL Switch (Phase 2 Start):**
   - Confirm `OD-01` (Shared DB default) and `OD-04` (Department–Service–Queue & timezone ownership) with the team.
   - Replace `Microsoft.EntityFrameworkCore.SqlServer` with `Npgsql.EntityFrameworkCore.PostgreSQL` in `SmartQueue.Infrastructure.csproj`; update `Program.cs` (`UseNpgsql`).
   - Remove template leftovers (`WeatherForecast.cs`, `SmartQueue.http`, `SmartQueue.Application/Class1.cs`).
   - Add `SmartQueue.Tests` (`xUnit`, `Testcontainers.PostgreSql`, `Microsoft.AspNetCore.Mvc.Testing`) to `SmartQueue.slnx`.
   - Create local `docker-compose.yml` for PostgreSQL 17 + pgAdmin (using env placeholders, zero hardcoded passwords) and configure `Serilog` + RFC 7807 global exception middleware.

2. **`B2` — 22-Entity Domain & EF Core Migrations:**
   - Refactor the 8 existing entities in `SmartQueue.Domain` and add the remaining 14 entities per [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md):
     - Fix `QueueTokenStatus`: rename `Serving` -> `InService` and add `Expired`.
     - Replace `QueueToken` linkage: make `CustomerUserId` nullable (for walk-ins), add `OrganizationId`, `BranchId`, `QueueId`, `CounterId`, `SourceChannel`, `IdempotencyKey`.
     - Update `QueueQrCode` -> `QrCredentials` with `ExpiresAt`, `OrganizationId`, `QueueId`; add `QueueJoinSessions`.
   - Configure EF Core `IEntityTypeConfiguration` mappings, composite tenant FKs, partial unique indexes (active token per customer per queue; active token per counter; open counter session; idempotency key), global query filters, and PostgreSQL RLS policies (`SET LOCAL app.current_tenant_id`).
   - Generate the initial PostgreSQL migration and verify on clean Docker DB.

3. **`B3` — Identity, JWT Authentication, RBAC & Tenant Context:**
   - Integrate ASP.NET Core Identity with `Users` and `CustomerProfiles`.
   - Implement `POST /api/auth/register`, `/login`, `/refresh` (token rotation), and `GET /api/auth/me` (gating OTP/phone verification on `OD-02`).
   - Implement `ITenantContext` middleware resolving `OrganizationId` strictly from verified JWT claims / `StaffMemberships` / `DisplayClient` scope—never from unvalidated client headers.
   - Configure scoped authorization policies for all 7 roles (`PlatformAdmin`, `OrgAdmin`, `BranchAdmin`, `Receptionist`, `CounterStaff`, `Customer`, `DisplayClient`) and rate limiting on `/auth/*`, `/qr`, `/queue-join-sessions`, `/tokens`.

4. **`B4` — Organization Hierarchy & Admin CRUD APIs:**
   - Implement admin endpoints (`/api/admin/organizations`, `branches`, `departments`, `services`, `queues`, `counters`, `counters/{id}/assignments`, `staff-memberships`, and `DisplayClient` provisioning) with `FluentValidation` and `AuditLogs`.
   - Create an idempotent Development/Staging database seeder (synthetic pilot org, Kathmandu branch, sample services `D`/`G`, queues, counters, and test accounts—no real passwords in Git).

5. **`B5` — Dynamic QR & Joining Session Engine:**
   - Implement `GET /api/services/{serviceId}/qr` (authorized for `DisplayClient` / branch staff only) issuing/returning a 30-second rotating `QrCredential` with zero PII/DB info.
   - Implement `POST /api/queue-join-sessions` (for `Customer`) validating QR signature/hash, server UTC expiry, revocation, and queue availability, and creating a customer-bound single-use 60-second `QueueJoinSession`.

6. **`B6` — Concurrent Token Allocation & Walk-In Engine:**
   - Implement `JoinQueue` (`POST /api/tokens`) in one PostgreSQL transaction: verify `Idempotency-Key`, consume `QueueJoinSession` (`consumed_at IS NULL AND expires_at > NOW()`), enforce one active token per customer per queue (`OD-03` for cross-service), atomically `UPSERT` `QueueDailySequences` using `Asia/Kathmandu` `BusinessDate`, insert `Tokens`, `TokenStatusHistory`, and `OutboxMessages`.
   - Implement `CreateWalkInToken` (`POST /api/queues/{queueId}/walk-in-tokens`) sharing the exact same daily sequence and FIFO stream (`CustomerUserId = null`).
   - Implement `GET /api/tokens/{tokenId}`, `/tokens/my-active`, and `/tokens/history`.

7. **`B7` — Queue Lifecycle & Multi-Counter Dispatch:**
   - Implement `CounterSessions` (`POST /counters/{id}/open`, `/close`) and `Queues` (`GET /queues/{id}`, `POST /queues/{id}/pause`, `/resume`).
   - Implement `CallNext` and `CompleteAndNext` using `SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1` ordered by `sequence_number ASC`.
   - Implement `StartService`, `Complete`, `Skip` (enforcing `OD-05` grace period), `Recall` (auditable `Skipped -> Called` per `OD-06`), and `Cancel` (per `OD-07`), plus actual `Waiting`-count position calculation and `AuditLogs`.
   - Implement daily rollover / end-of-day cleanup worker rules once `OD-08` is resolved.

8. **`B8` — SignalR Real-Time Hub:**
   - Implement `/hubs/queue` with JWT query-string auth over WSS and server-side group assignment (`org:`, `branch:`, `queue:`, `counter:`, `token:`, `customer:`).
   - Increment `Queues.Revision` on every queue mutation and publish the 11 SignalR events strictly **after** PostgreSQL commit succeeds.

9. **`B9` — Device Registration, Transactional Outbox & FCM:**
   - Implement `POST /api/devices`, `DELETE /api/devices/{deviceId}`, and `GET /api/notifications`.
   - Implement `.NET BackgroundService` outbox poller (`FOR UPDATE SKIP LOCKED`) evaluating threshold crossings (`10`, `5`, `2`, `TokenCalled`, `QueuePaused`), urgency suppression, `NotificationLogs` deduplication, exponential backoff retries, and automatic deactivation of `UNREGISTERED` FCM tokens.

---

### 3.2 Track B — Person 1 (Android Developer: `A1` through `A8`)

Execute in order alongside `A` -> Backend integration checkpoints:

1. **`A1` — Networking, Permissions & Architecture Foundation:**
   - Add `<uses-permission android:name="android.permission.INTERNET" />` and `POST_NOTIFICATIONS` (for Android 13+ / API 33+) to `AndroidManifest.xml`.
   - Add REST client dependencies (e.g., Retrofit + OkHttp + Gson/Moshi + OkHttp `Authenticator` for `/api/auth/refresh` + UUID `Idempotency-Key` interceptor) in `app/build.gradle.kts`.
   - Create `EncryptedSharedPreferences` / secure token storage for JWT + refresh tokens (replacing local-only assumption in `ProfileManager`).
   - Introduce repository interfaces so `A2`–`A5` run against mock JSON fixtures until `IC-2`/`IC-3`.

2. **`A2` — Universal Customer Authentication Flow:**
   - Update `SplashActivity` to check stored refresh/access token validity (routing unauthenticated users to `LoginActivity` instead of skipping directly to `ProfileActivity`).
   - Wire `LoginActivity` to `POST /api/auth/login` and `RegisterActivity` to `POST /api/auth/register` (aligning OTP UI with `OD-02`).

3. **`A3` — Dynamic QR Scan -> Service Confirmation Flow:**
   - Refactor `ScannerActivity` (`CameraX` + `ML Kit`): replace the prototype `AlertDialog` with an API call to `POST /api/queue-join-sessions` sending `qrPayload`, showing a loading spinner and resuming camera cleanly on recoverable errors.
   - Build **Service Confirmation Activity/Fragment**: displays organization, branch, service, live waiting count, active open counters, a visible **60-second session countdown**, and a **Confirm Join** button. Handle `410 QR_EXPIRED` with a *"QR expired — Scan again"* action.

4. **`A4` — Token Creation & Live Digital Token Screen:**
   - On **Confirm**, generate a single per-attempt UUID `Idempotency-Key` and call `POST /api/tokens` (reusing the same `Idempotency-Key` if retrying after timeout).
   - Build **Digital Token Screen**: shows `displayNumber` (`D-025`), organization/branch/service, status badge (`Waiting`/`Called`/`InService`), `waitingAheadCount`, assigned counter when called, notification permission status banner, and **Cancel Token** button (`POST /api/tokens/{id}/cancel`, enabled per `OD-07`).

5. **`A5` — Home Dashboard, Token History & Profile Sync:**
   - Wire `MainActivity` (`activity_dashboard.xml`) to `GET /api/tokens/my-active` (displaying active token cards + quick QR scan FAB/button).
   - Build **Token History Screen** with paginated `GET /api/tokens/history` across all participating organizations.
   - Sync `ProfileActivity` with `GET /api/auth/me` (removing offline-only local profile dependency).

6. **`A6` — SignalR Foreground Live Updates & Reconnect Sync:**
   - Add Microsoft SignalR Java client dependency; connect to `/hubs/queue` with customer JWT while app is in foreground.
   - Subscribe to `TokenCalled`, `ServiceStarted`, `TokenCompleted`, `TokenSkipped`, `TokenRecalled`, `TokenCancelled`, `QueueUpdated`, `QueuePaused`, `QueueResumed`.
   - Implement reconnect & `onResume()` sync: fetch `GET /api/tokens/{tokenId}` (and `/my-active`), update `lastAppliedRevision`, and discard any incoming SignalR frame with `revision <= lastAppliedRevision`.

7. **`A7` — Firebase Cloud Messaging (FCM) & In-App Notifications:**
   - Integrate Firebase Messaging SDK (`google-services` configuration—keep real config out of public/unintended commits per team secret rules).
   - Implement `FirebaseMessagingService` (`onNewToken` -> `POST /api/devices`; `onMessageReceived` -> high-priority local notification channel for `TokenCalled` / threshold alerts).
   - Unregister device (`DELETE /api/devices/{deviceId}`) on logout.
   - Build **Notifications Screen** wired to `GET /api/notifications` and prompt politely for `POST_NOTIFICATIONS` permission with a clear explanation when denied.

8. **`A8` — Edge-Case Hardening & Device Testing:**
   - Verify camera permission denial recovery, notification-revoked warning banner, duplicate-tap debounce on Confirm/Cancel, offline state banner, and background-to-foreground state resynchronization.

---

### 3.3 Track C — Person 3 (Frontend Angular Developer: `F1` through `F8`)

1. **`F1` — Angular Workspace Setup & Core Infrastructure:**
   - Initialize desktop-oriented Angular workspace (confirm folder placement e.g., `Frontend/` or `Web/` in Phase 1; add `node_modules/`, `dist/`, `.angular/` to `.gitignore`).
   - Build core `AuthService` (JWT + automatic single-flight `/api/auth/refresh` interceptor), `ErrorInterceptor` (parsing RFC 7807 `ProblemDetails`), `IdempotencyInterceptor` (attaching UUID `Idempotency-Key` on mutation commands), and role-based route guards.
   - Configure mock interceptor mode so `F2`–`F6` run independently of Backend before `IC-2`/`IC-3`.

2. **`F2` — Authentication & Scoped Workspace Shell:**
   - Build Staff/Admin/Display login screen (`POST /api/auth/login`) and fetch `GET /api/auth/me`.
   - Build responsive desktop sidebar/header showing active Organization, active Branch selector (when user has multi-branch scope), and active Role navigation.

3. **`F3` — Organization & Branch Administration Portal:**
   - Build CRUD views (`OrgAdmin` / `BranchAdmin` / `PlatformAdmin` scoped):
     - Organizations (`PlatformAdmin`) & Branches (name, address, operating hours, `TimeZoneId` per `OD-04`).
     - Departments (`OD-04`), Services (name, unique `tokenPrefix`), and Queues (thresholds `[10, 5, 2]`, grace period `OD-05`).
     - Counters & Counter-to-Queue assignments (`CounterAssignments`).
     - Staff Memberships & Role Assignment + Display Client credential management.

4. **`F4` — Staff Counter Dashboard:**
   - Counter selector + `Open Counter` / `Close Counter` toggle (`CounterSessions`).
   - Primary workspace: currently `Called`/`InService` token banner, grace-period timer (`OD-05`), upcoming `Waiting` tokens list, queue `Paused`/`Active` badge, and today's waiting/completed/skipped counters.
   - Single-click action bar: `Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`, `Pause`/`Resume`—with **in-flight button locking** (preventing double clicks) and clear toast/banner messages for `Queue Empty`, `QUEUE_PAUSED`, `GRACE_PERIOD_NOT_ELAPSED`, or `403`.

5. **`F5` — Receptionist Walk-In Token Issuance:**
   - Quick-issue modal/panel (`Receptionist` / `Admin`) calling `POST /api/queues/{queueId}/walk-in-tokens` and displaying the issued `displayNumber` (`D-026`) immediately.
   - Optional thermal-receipt browser print view (`@media print` CSS) gated on `OD-10`.

6. **`F6` — Public Display Kiosk Views (2 Dedicated Routes):**
   - **Dynamic QR Display (`/display/qr/:serviceId`):** Authenticated as `DisplayClient`; polls/fetches `GET /api/services/{serviceId}/qr`; renders large scannable QR code, organization/branch/service header, live waiting count, and smooth **30-second rotation countdown** (auto-refreshing before expiry with retry on transient network drop).
   - **Live Token Display (`/display/board/:branchId`):** Full-screen high-contrast TV/monitor layout showing **only** `DisplayNumber` + `CounterName` + `Status` (`Called`/`InService`) + queue pause banner. **Strict rule: zero customer names, phone numbers, or medical/bank details.**

7. **`F7` — SignalR Live Sync & Reconnect Recovery:**
   - Implement shared `QueueSignalRService` (`@microsoft/signalr`) connecting to `/hubs/queue` with bearer token factory.
   - Handle all 11 events to update Staff Counter Dashboard and Public Displays live without manual refresh.
   - On `onreconnected`, immediately call REST `GET /api/queues/{queueId}` and discard stale SignalR events where `event.revision <= currentQueueRevision`.

8. **`F8` — Operational Polish & Kiosk Stability:**
   - Add basic daily statistics summary view (totals served, skipped, cancelled, active counters), connection-status indicator (`Live` vs `Reconnecting...`), and 8-hour browser tab memory/token-refresh stability verification for lobby TVs.

---

## 4. Backend API & SignalR Contract Matrix

All contracts below are `PROPOSED` (except `GET /api/health`, `IMPLEMENTED`). Full DTO schemas are defined in [05 — API & Integrations](./05-api-and-integrations.md).

| Group | Routes / Events | Consumer(s) | Client Needed In | Backend Delivers In | Key Contract Rules |
|---|---|---|---|---|---|
| **Health** | `GET /api/health` | DevOps, Angular, Android | Phase 2 | `IMPLEMENTED` | Anonymous; returns UTC `serverTime` |
| **Auth** | `POST /auth/register`, `/login`, `/refresh`; `GET /auth/me` | Android (P1), Angular (P3) | Phase 2 (`IC-2`) | `B3` (Phase 2) | `OD-02` OTP gate; rotating refresh tokens |
| **Admin** | `/api/admin/{organizations,branches,departments,services,queues,counters,staff-memberships}` | Angular Admin (P3) | Phase 2 (`IC-2`) | `B4` (Phase 2) | Scoped RBAC (`PlatformAdmin`/`OrgAdmin`/`BranchAdmin`) |
| **QR & Join** | `GET /services/{id}/qr`; `POST /queue-join-sessions` | Angular QR Display (P3), Android (P1) | Phase 4 (`IC-3`) | `B5` (Phase 3) | QR endpoint restricted to `DisplayClient`/staff; 30s QR, 60s single-use session |
| **Tokens** | `POST /tokens`, `/tokens/{id}/cancel`, `/queues/{id}/walk-in-tokens`; `GET /tokens/{id}`, `/my-active`, `/history` | Android (P1), Angular Walk-In (P3) | Phase 4 (`IC-3`) | `B6` (Phase 3) | `Idempotency-Key` required on creates; paginated `/history`; `OD-03`/`OD-07` |
| **Queues & Counters** | `GET /queues/{id}`; `POST /queues/{id}/{pause,resume}`; `POST /counters/{id}/{open,close,call-next,complete-and-next}` | Angular Staff & Live Display (P3) | Phase 4 (`IC-3`) | `B7` (Phase 3) | `Idempotency-Key` on `call-next`/`complete-and-next`; explicit empty-queue response |
| **Staff Actions** | `POST /tokens/{id}/{start,complete,skip,recall}` | Angular Staff (P3) | Phase 4 (`IC-3`) | `B7` (Phase 3) | `409 Conflict` on invalid transitions; `OD-05` grace period, `OD-06` recall |
| **Devices & Alerts** | `POST /devices`, `DELETE /devices/{id}`, `GET /notifications` | Android (P1) | Phase 6 (`IC-5`) | `B9` (Phase 6) | Platform `"Android"`; paginated history |
| **SignalR Hub** | `/hubs/queue` + 11 events (`TokenCreated`..`QueueResumed`) | Android (P1), Angular Staff & Displays (P3) | Phase 5 (`IC-4`) | `B8` (Phase 5) | Post-commit only; monotonic `revision` on every event; REST resync on reconnect |

---

## 5. Database Dependencies & Integration Requirements

### 5.1 Pre-Migration Blockers (Must Complete in `B1`–`B2`)

Person 2 **must not** generate EF Core initial migrations until:

1. `OD-01` (Shared DB recommended default) and `OD-04` (`Department`/`Service`/`Queue` FKs + `TimeZoneId`) are confirmed.
2. `SmartQueue.Infrastructure` switches from `SqlServer` to `Npgsql.EntityFrameworkCore.PostgreSQL`.
3. All 22 conceptual entities from [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) are modeled with aligned enums (`QueueTokenStatus.InService` + `Expired`), nullable `Tokens.CustomerUserId`, and partial unique indexes.

### 5.2 Module-to-Table Dependency Map (`PROPOSED`)

| Backend Step | Required PostgreSQL Tables & Constraints | Client Integration Unlocked |
|---|---|---|
| `B2`–`B3` | `Organizations`, `Users`, `CustomerProfiles`, `Roles`, `Permissions`, `StaffMemberships` | Android & Angular Login/Register (`IC-2`) |
| `B4` | `Branches`, `Departments`, `Services`, `Queues`, `Counters`, `CounterAssignments`, `AuditLogs` | Angular Admin Configuration (`IC-2`) |
| `B5` | `QrCredentials`, `QueueJoinSessions` (unconsumed partial index) | Angular QR Display & Android Scanner/Confirm (`IC-3`) |
| `B6` | `QueueDailySequences` (`UNIQUE(queue_id, business_date)`), `Tokens` (`UNIQUE` sequence, active customer, idempotency), `TokenStatusHistory`, `OutboxMessages` | Android Join/History & Receptionist Walk-Ins (`IC-3`) |
| `B7` | `CounterSessions` (`UNIQUE(counter_id) WHERE closed_at IS NULL`), `Tokens` (`UNIQUE` active counter + `SKIP LOCKED`) | Angular Multi-Counter Staff Operations (`IC-3`) |
| `B8` | `Queues.Revision` (`bigint` monotonic counter) | SignalR Live Updates & Reconnect Sync (`IC-4`) |
| `B9` | `DeviceRegistrations` (`UNIQUE(fcm_token)`), `NotificationLogs` (`UNIQUE(token_id, deduplication_key)`), `OutboxMessages` (`SKIP LOCKED` poll index) | Android FCM Push & Notification History (`IC-5`) |

### 5.3 Shared Local Test Seed Data

To streamline `IC-2` through `IC-6`, Person 2 maintains a local-dev seed script creating consistent non-secret test fixtures:
- **Organization:** *Pilot Clinic / ABC Demo Bank* (`Asia/Kathmandu`)
- **Branch:** *Kathmandu Main Branch*
- **Services & Queues:** *Cash Deposit* (`D`), *General OPD* (`G`)
- **Counters:** *Counter 01*, *Counter 02* (both assigned to Queue `D`)
- **Synthetic Test Accounts:** `orgadmin`, `branchadmin`, `staff1`, `staff2`, `receptionist1`, `display1`, `customer1`, `customer2` (passwords loaded via local dev config/env only—never committed as production defaults).

---

## 6. Parallelization Plan vs Cross-Developer Dependencies

### 6.1 Tasks That Run Safely in Parallel

| Timeframe | Person 1 (Android) | Person 2 (Backend) | Person 3 (Angular) |
|---|---|---|---|
| **Phase 1** | Audit Android layouts & design DTOs | Finalize 22-entity ERD & OpenAPI/SignalR spec | Design Angular routes, layouts & mock schemas |
| **Phase 2** | `A1` Net stack + `A2` Auth UI (against mocks) | `B1` Npgsql + `B2` Migrations + `B3` Auth + `B4` Admin APIs | `F1` Workspace + `F2` Login shell + `F3` Admin UI (against mocks) |
| **Phase 3** | `A3` Confirm UI + `A4` Token card + `A5` History UI (against mocks) | `B5` QR/Sessions + `B6` Atomic Tokens + `B7` Lifecycle & `SKIP LOCKED` | `F4` Staff Counter UI + `F5` Walk-In UI + `F6` QR/Live Display UIs (against mocks) |
| **Phase 5** | `A6` Android SignalR client & `revision` state | `B8` SignalR Hub & post-commit event emission | `F7` Angular SignalR service & display auto-sync |
| **Phase 6** | `A7` FCM client + `A8` UX hardening | `B9` Outbox `BackgroundService` + FCM worker | `F8` Basic stats, print CSS & kiosk stability |

### 6.2 Strict Cross-Developer Dependencies (Critical Path)

| Blocked Task | Depends On | Producer -> Consumer Handoff | Mitigation to Avoid Blocking |
|---|---|---|---|
| `A2`–`A5` & `F2`–`F6` real wiring | `B3`–`B7` & `IC-1` | OpenAPI JSON + ProblemDetails error codes (`P2` -> `P1`, `P3`) | Freeze DTOs in Phase 1; P1 & P3 develop UI against mock repositories/interceptors during Phases 2–3. |
| Android QR end-to-end test (`A3`) | Angular QR Display (`F6`) + Backend QR API (`B5`) | Live rotating QR rendered by Angular (`P3` + `P2` -> `P1`) | P1 can test against a simple local QR generator endpoint or Swagger JSON until `F6` is wired. |
| SignalR integration (`A6`, `F7`) | `B8` (`/hubs/queue`) | Event names, group rules & `revision` field (`P2` -> `P1`, `P3`) | Test state reducers locally with simulated JSON event payloads first. |
| FCM physical device test (`A7`) | `B9` + Firebase project setup | Firebase project config (`google-services.json` for P1, server credentials for P2) | P2 tests outbox + threshold logic with mocked `IPushNotificationSender` (`TC-11`, `TC-12`) first. |
| **Open Decision Gates** | Team / Stakeholder alignment | `OD-01`, `OD-04` block `B2`; `OD-02` blocks `B3`/`A2`; `OD-03`, `OD-05`–`OD-07` block `B6`/`B7`/`A4`/`F4`; `OD-10` blocks `F5`; `OD-11` blocks Phase 8 | Resolve `OD-01`–`OD-10` in Phase 1 (`IC-1`); resolve `OD-11`–`OD-12` before Phase 7/8. |

---

## 7. Shared Git Workflow & Collaboration Guidelines

### 7.1 Repository Structure & Branching (`PROPOSED`)

- **Monorepo Alignment:** The repository currently uses a single monorepo (`Android/`, `Backend/`, `docs/`), differing from `Details.md` Sec 12's four-repo suggestion. Confirm keeping the monorepo in Phase 1 and place the new Angular workspace at `Web/` (or `Frontend/`) with matching `.gitignore` updates.
- **Branch Strategy on `main`:**
  - `main` must stay buildable and never receive direct unreviewed pushes during active development.
  - Use short-lived branches per developer and module:
    - Android (P1): `feat/android-<topic>` (e.g., `feat/android-qr-confirm`)
    - Backend (P2): `feat/backend-<topic>` (e.g., `feat/backend-queue-engine`)
    - Frontend (P3): `feat/web-<topic>` (e.g., `feat/web-staff-dashboard`)
    - Bug fixes & Docs: `fix/<area>-<topic>`, `docs/<topic>`

### 7.2 Pull Requests, Contract Changes & Merge Hygiene

1. **Folder Ownership Prevents Conflicts:** P1 edits only `Android/`, P2 edits only `Backend/`, P3 edits only the Angular directory. Shared edits to `.gitignore` or `docs/` are coordinated explicitly.
2. **Contract-Change Protocol (Zero Surprises):**
   - If P2 needs to rename a field, route, error code, or SignalR event, P2 **must** update [05 — API & Integrations](./05-api-and-integrations.md) and OpenAPI first, tag **both P1 and P3** on the PR, and coordinate client updates before merging breaking changes.
3. **PR Review Pairing:**
   - Backend API/schema PRs: reviewed by at least one client developer (contract check) + self-verified tests.
   - Android / Angular PRs: verified build + UI/unit checks; cross-checked against `05-api-and-integrations.md`.
4. **Secret Hygiene:** Never commit PostgreSQL passwords, JWT signing keys, `google-services.json` private/sensitive server keys, Android release keystores, or `.env` files. Use `dotnet user-secrets` and local `.env.example` templates with placeholders.

---

## 8. Integration Checkpoints & Testing Responsibilities

### 8.1 Six Mandatory Integration Checkpoints (`IC-1` – `IC-6`)

| Checkpoint | Timing | Participants | Verification Scenario (Must Pass Together Live) |
|---|---|---|---|
| **`IC-1`** | End of Phase 1 | P1, P2, P3 | `OD-01`–`OD-10` closed; 22-entity ERD, OpenAPI DTOs, ProblemDetails codes, and 11 SignalR payloads signed off. |
| **`IC-2`** | End of Phase 2 | P1, P2, P3 | Android (`A2`) and Angular (`F2`) authenticate via JWT; Angular Admin (`F3`) creates Branch, Service (`D`), Queue, Counters 01 & 02, and Staff memberships on PostgreSQL. |
| **`IC-3`** | End of Phase 4 | P1, P2, P3 | **Full REST Loop:** Angular QR Display shows rotating QR -> Android scans, confirms `QueueJoinSession`, receives `D-001` -> Receptionist issues walk-in `D-002` -> Staff calls/starts/completes/skips/recalls -> Android views History & Cancels a waiting token. |
| **`IC-4`** | End of Phase 5 | P1, P2, P3 | **Live Sync:** Staff calls `D-001` at Counter 01 -> Android digital token, Angular Staff Dashboard, and Public Live Board update instantly via SignalR; disconnect Android network, advance queue, reconnect -> REST snapshot syncs and stale `revision` ignored (`TC-10`). |
| **`IC-5`** | End of Phase 6 | P1, P2 | **Push Delivery:** 12 tokens queued; staff advances queue across `10`, `5`, `2`, and `TokenCalled` thresholds -> physical Android device receives prioritized, deduplicated background FCM alerts; pause queue sends interruption alert. |
| **`IC-6`** | End of Phase 7 | P1, P2, P3 | All `TC-01`–`TC-12` automated tests pass; multi-counter simultaneous `Call Next` (`TC-03`), 100 simultaneous joins (`TC-01`), cross-tenant block (`TC-07`), restart recovery (`TC-09`), rollover (`TC-06`), and backup/restore drill verified. |

### 8.2 Testing Ownership Matrix (`TC-01` – `TC-12` & Client Suites)

| Developer | Automated & Manual Testing Responsibilities |
|---|---|
| **Person 1 (Android)** | • JUnit unit tests for revision state reducer, idempotency key reuse, and DTO parsing<br>• Espresso / UI tests for auth validation, QR expiry recovery, and duplicate-tap guards<br>• Physical Android verification of CameraX scan, `POST_NOTIFICATIONS` permission states, SignalR reconnect (`IC-4`), and background FCM (`IC-5`) |
| **Person 2 (Backend)** | • `xUnit` unit tests for 7-state token transitions, invalid transition rejection (`TC-04`), waiting-ahead calculation, and threshold crossing/priority math<br>• `xUnit` + `Testcontainers` (PostgreSQL) integration tests covering **`TC-01`, `TC-02`, `TC-03`, `TC-05`, `TC-06`, `TC-07`, `TC-08`, `TC-09`, `TC-10`, `TC-11`, `TC-12`**<br>• Rate-limit & security verification + PostgreSQL backup/restore drill |
| **Person 3 (Angular)** | • Component/service unit tests for Auth/Refresh interceptor, double-submit button lock, and SignalR `revision` guard<br>• E2E/integration verification of Admin CRUD, Staff multi-counter actions, Walk-in issuance, 30s QR countdown renewal, and **zero-PII audit** on Public Live Display (`F6`) |

---

## 9. Phase-by-Phase Deliverables & Acceptance Criteria

| Phase | Person 1 (Android) Deliverables | Person 2 (Backend) Deliverables | Person 3 (Angular) Deliverables | Phase Acceptance Criteria |
|---|---|---|---|---|
| **1. Validation** | Screen/DTO gap review | Final ERD (`04`), OpenAPI contract (`05`), resolved `OD-01`–`OD-10` | Admin/Staff/Display wireframes & repo path check | `IC-1` signed off; zero unresolved schema/auth blockers. |
| **2. Foundation** | `A1` net stack + `A2` Auth UI (stubbed/wired) | `B1`–`B4` (`Npgsql`, migrations, Auth, Admin APIs) | `F1`–`F3` workspace, Login, Admin CRUD UIs | `IC-2` passes; `TC-07` cross-tenant tests green in CI. |
| **3. Queue Engine** | `A3`–`A5` QR Confirm, Token, History UIs (stubbed) | `B5`–`B7` (QR, atomic tokens, walk-ins, `SKIP LOCKED`) | `F4`–`F6` Staff, Walk-In & Public Display UIs (stubbed) | Backend unit + concurrency tests (`TC-01`–`TC-08`) pass; client UIs demoed with mocks. |
| **4. REST Integration** | All Android screens wired to live `.NET 10` APIs | Seed data, bug fixes, full API integration suite | All Angular portals wired to live `.NET 10` APIs | `IC-3` full REST customer & staff loop completes end-to-end. |
| **5. Real-Time Sync** | `A6` SignalR + REST reconnect + `revision` guard | `B8` SignalR hub + 11 post-commit events | `F7` SignalR across Staff + QR + Live Token displays | `IC-4` passes; `TC-10` reconnect/stale-revision verified. |
| **6. Notifications** | `A7`–`A8` FCM service, device APIs, edge-case UX | `B9` Outbox `BackgroundService`, threshold/dedup, FCM | `F8` operational stats & kiosk stability polish | `IC-5` passes; physical Android receives background FCM; `TC-11`/`TC-12` pass. |
| **7. Verification** | Signed release-candidate APK + device test log | `TC-01`–`TC-12` green, security audit, restore drill | Production Angular build + zero-PII & kiosk soak check | `IC-6` passes; all pilot acceptance criteria from [01](./01-product-requirements.md#111-pilot-readiness--acceptance-criteria-proposed) satisfied. |
| **8. Pilot** | Pilot APK distributed / guided onboarding | Live hosted API + PostgreSQL + Serilog monitoring (`OD-11`) | Live web portal + branch monitor/TV display setup | Pilot org operates live queues cleanly for full business day(s). |

---

## 10. Final End-to-End Integration & Pilot Deployment Checklist

Use this checklist before onboarding the first pilot clinic, diagnostic lab, or service center:

### Governance & Decisions
- [ ] All `OPEN` policies (`OD-01`–`OD-10`) resolved and recorded in [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md).
- [ ] Hosting, PostgreSQL operations, and desktop browser/PWA choices (`OD-11`) finalized and cost-checked.
- [ ] Pilot organization agreement and non-emergency scope confirmed (no emergency triage in MVP).

### Backend & PostgreSQL Readiness
- [ ] `SqlServer` completely removed; `Npgsql` migrations apply cleanly from scratch on PostgreSQL.
- [ ] All 12 test cases (`TC-01`–`TC-12`) pass in CI against `Testcontainers` PostgreSQL.
- [ ] EF Core query filters, composite FKs, and PostgreSQL RLS verified against cross-tenant access (`TC-07`).
- [ ] HTTPS/TLS, rate limiting, JWT signing secrets, and Firebase service credentials configured outside Git.
- [ ] `Serilog` structured logging, `/api/health` monitoring, and automated PostgreSQL backups + **tested restore drill** completed.

### Android & Angular Readiness
- [ ] Android APK tested on physical devices (camera permission granted/denied, `POST_NOTIFICATIONS` granted/denied, QR 30s rotation + 60s session edge cases, SignalR reconnect, background FCM push).
- [ ] Angular Staff Dashboard double-submission protection verified (`Call Next`, `Complete & Next`, `Skip`, `Recall`, `Walk-In`).
- [ ] Angular Live Token Display audited to confirm **zero PII** (only token number, counter, and status shown).
- [ ] Angular Public QR Display verified for continuous operation and automatic 30-second QR renewal.

### End-to-End Pilot Dry-Run
- [ ] Combined smartphone QR + receptionist walk-in dry run confirms shared sequence (`001`, `002`, ...) and fair FIFO ordering.
- [ ] Two staff browsers simultaneously calling `Call Next` confirm distinct token assignment (`TC-03`).
- [ ] Simulated backend restart mid-queue confirms zero lost tokens, zero lost outbox messages, and automatic client recovery (`TC-09`, `TC-10`).
- [ ] `Asia/Kathmandu` midnight rollover verified to start at `001` while retaining history (`TC-06`).
- [ ] Pilot staff and receptionists trained; incident recovery runbook ready.

---

## Related Documentation

- [Documentation Index](./README.md) — Central navigation and status legend
- [01 — Product Requirements](./01-product-requirements.md) — Journeys, roles, and MVP scope
- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — Hierarchy, QR, concurrency, and state machine
- [03 — System Architecture](./03-system-architecture.md) — Clean Architecture layers and component responsibilities
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — 22-entity ERD, isolation, and PostgreSQL SQL
- [05 — API & Integrations](./05-api-and-integrations.md) — Exact REST routes, DTOs, SignalR events, and FCM Outbox
- [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md) — Security controls, `TC-01`–`TC-12`, Docker, and operations
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — Open decisions (`OD-01`–`OD-12`), ADRs, scaffold gaps, and traceability
