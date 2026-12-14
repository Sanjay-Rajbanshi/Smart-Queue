# 01 — Product Requirements

> **Document Purpose:** Define SmartQueue's business goals, target segments in Nepal, user roles, end-to-end customer and staff journeys, functional and non-functional requirements, MVP boundaries, and pilot acceptance criteria.  
> **Primary Source:** [Details.md](./Details.md) (SmartQueue Product Requirements & Technical Architecture Specification V2.0, 04 December 2026).  
> **Status Legend:** `IMPLEMENTED` (verified in codebase) | `PROPOSED` (planned V2.0 baseline, pending team approval) | `OPEN` (unresolved decision) | `DEFERRED` (post-MVP) | `APPROVED` (formally signed off — none currently).

---

## 1. Product Overview & Vision

**SmartQueue** (*"Wait smarter, not longer"*) is a multi-tenant, QR-based customer queue management platform built initially for service organizations in Nepal (`PROPOSED`).

Customers visit a participating physical branch, scan a dynamic QR code displayed at the service point using a universal Android application, receive a digital token, track live queue progress remotely, and return shortly before their turn. Staff and organization administrators manage branches, services, counters, walk-in tokens, and queue progression through a browser-based Angular portal, while public displays broadcast live QR codes and currently serving tokens.

### Core Vision Pillars (`PROPOSED`)

- **Universal Customer Experience:** One customer account and one Android application usable across all participating SmartQueue organizations.
- **Usable Waiting Time:** SmartQueue does not necessarily shorten service processing duration; instead, it eliminates uncertain physical waiting so customers can spend time productively elsewhere until alerted.
- **Walk-In Inclusivity:** Customers without smartphones receive staff-issued walk-in tokens that share the exact same queue, numbering sequence, and fairness rules.
- **Affordable Deployment:** Browser-based staff/admin/display tooling and minimal hardware assumptions (reusing existing TVs/monitors; optional printing).
- **Strict Tenant Isolation:** Robust separation of operational data across competing or regulated organizations on a shared platform.

---

## 2. Problems SmartQueue Solves

Conventional paper tokens, verbal queues, and static lobby displays create friction for both visitors and staff:

| Problem Area | Conventional Impact | SmartQueue Resolution (`PROPOSED`) |
|---|---|---|
| **Physical Crowding** | Waiting areas overflow when customers must stay near counters to hear token calls. | Customers join via QR and wait remotely while tracking live position on Android. |
| **Uncertain Wait Times** | Customers cannot tell how fast a queue moves or when to return, leading to wasted hours. | Live waiting-ahead counts, optional baseline wait estimates, and threshold-crossing FCM alerts. |
| **Missed Turns & Disputes** | Customers who step away miss announcements; manual paper slips invite queue-jumping disputes. | Transactional FIFO token sequencing, server-side position tracking, and auditable skip/recall workflows. |
| **Limited Operational Visibility** | Branch managers lack live metrics on active counters, waiting depth, and completed/skipped counts. | Real-time SignalR-updated staff dashboard and audit history per counter, queue, and branch. |
| **Hardware & Maintenance Cost** | Dedicated kiosk terminals and proprietary desktop software increase upfront cost for SMEs. | Dynamic QR shown on existing monitors/screens; browser-based Angular staff portal avoids desktop installs. |

---

## 3. Target Organizations in Nepal & Practical Examples

SmartQueue targets high-footfall, appointment-light or walk-in service venues across Nepal (`PROPOSED`).

| Segment | Representative Services | Practical Operational Example |
|---|---|---|
| **Banks** | Cash deposits, cash withdrawals, account/customer service | **ABC Bank (Kathmandu Branch):** Customer scans the *Cash Deposit* QR (`D-` prefix), receives `D-025`, runs nearby errands while waiting, returns at the `2 waiting ahead` alert, and completes the deposit at Counter 02 when called. |
| **Hospitals & Clinics** | General OPD, billing, registration, consultation | **Outpatient Clinic:** Patient scans the *General OPD* QR at reception, waits in a less crowded lounge or nearby café, and returns when notified. Elderly or non-smartphone patients receive a walk-in token from the receptionist on the same sequence. |
| **Diagnostic Labs** | Sample collection, report collection | **Diagnostic Center:** Morning visitors scan *Sample Collection* (`S-` prefix), then later return or scan *Report Collection* (`R-` prefix). Public displays show only token numbers (e.g., `S-014 -> Counter 01`) without exposing medical details. |
| **Government & Universities** | Document processing, registration, fee payment | **University / Municipal Office:** Students or citizens scan service-specific QR codes for *Fee Payment* or *Transcript Verification*, reducing hallway congestion during peak admission or renewal windows. |
| **Service Businesses** | Vehicle servicing, insurance claims, telecom support | **Telecom / Insurance Center:** Walk-in customers join the *SIM Replacement* or *Claims Desk* queue via QR and monitor progress from their phone. |

### Initial Pilot Target (`PROPOSED`)

- **Preferred Pilot Venue:** A small clinic, diagnostic laboratory, or service center with **no established digital queue system**.
- **Explicit Pilot Exclusion:** Avoid emergency triage and safety-critical medical prioritization in the MVP. Validate core customer demand, staff usability, and operational reliability before commercial expansion.

---

## 4. User Roles & Personas

SmartQueue strictly separates **customer-facing** functionality from **organizational** operations (`PROPOSED`).

### 4.1 Customer-Facing Role

| Role | Scope | Primary Capabilities (`PROPOSED`) |
|---|---|---|
| **Customer** | Global platform user; scoped to own profile, device registrations, and own tokens | Register/login (`OPEN` auth/OTP details), scan branch dynamic QR, confirm service details, receive digital token, track live waiting position, receive FCM alerts, cancel eligible active token, view cross-organization token history, manage notification preferences. |

### 4.2 Organizational & Platform Roles

| Role | Scope | Primary Capabilities (`PROPOSED`) |
|---|---|---|
| **Counter Staff** (`CounterStaff`) | Assigned branch/service/counter | Open/close assigned counter, `Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`, monitor current token and upcoming queue. |
| **Receptionist** (`Receptionist`) | Assigned branch / authorized queues | Issue walk-in tokens for customers without smartphones and perform permitted queue actions (e.g., assist with cancellations or status checks). |
| **Branch Administrator** (`BranchAdmin`) | Assigned branch | Configure branch services/queues/counters, assign staff to counters, manage branch operating hours, pause/resume queues, manage branch QR/live displays. |
| **Organization Administrator** (`OrgAdmin`) | Entire organization (all branches) | Manage organization profile, create branches/departments/services/queues/counters, manage staff accounts and scoped roles, configure prefixes, notification thresholds, and grace periods. |
| **Display Client** (`DisplayClient`) | Assigned branch/service public display | Authenticate as a restricted display client to render rotating dynamic QR screens and/or live now-serving token boards with zero PII exposure. |
| **Platform Administrator** (`PlatformAdmin`) | Platform-wide registry | Onboard and configure participating organizations, manage organization registry/status, oversee platform-level operations. |

---

## 5. Complete Customer Journey

### 5.1 Smartphone Customer Flow (7-Stage Walkthrough)

Using the **ABC Bank — Kathmandu Branch — Cash Deposit** scenario (`PROPOSED`):

| Stage | Actor / Trigger | System & User Behavior |
|---|---|---|
| **1. Arrive & Scan** | Customer arrives at Kathmandu branch and opens Android app | Customer scans the rotating dynamic QR code shown on the branch monitor/staff screen for *Cash Deposit*. |
| **2. Confirm** | Android app sends QR credential to backend | Backend validates QR authenticity, expiry (30s rotation), scope, and queue availability, and issues a single-use 60-second `QueueJoinSession`. Screen displays branch (*Kathmandu*), service (*Cash Deposit*), current waiting count, and active counters. Customer taps **Confirm**. |
| **3. Receive Token** | Customer confirms join | Backend atomically validates session/idempotency, increments the daily sequence for `(Cash Deposit Queue, today's business date)`, creates token **`D-025`**, marks the join session consumed, persists an outbox record, commits, and returns `D-025`. |
| **4. Wait Remotely** | Customer leaves the immediate waiting area | Android app maintains live status over SignalR (foreground) and receives FCM alerts (background). Position shows actual eligible `Waiting` tokens ahead (e.g., `19 waiting ahead`). |
| **5. Return** | Queue advances across thresholds | When waiting-ahead count crosses configured thresholds (`10`, `5`, `2`), backend outbox worker dispatches FCM alerts (*"Your turn is very close"*). Customer walks back toward the branch. |
| **6. Receive Service** | Counter 02 staff clicks `Call Next` | Token `D-025` transitions `Waiting -> Called`, assigned to `Counter 02`. Customer receives urgent FCM alert (*"Proceed to Counter 02"*) and public display updates. Customer arrives; staff confirms presence and clicks `Start Service` (`Called -> InService`). |
| **7. Finish** | Service completes | Staff clicks `Complete` (or `Complete & Next`). Token `D-025` transitions `InService -> Completed` and moves into the customer's cross-organization Token History. |

#### Illustrative Digital Token Card (`PROPOSED`)

```text
+--------------------------------------------------+
| ABC BANK / CASH DEPOSIT                   D-025  |
+--------------------------------------------------+
| Branch:              Kathmandu                   |
| Status:              Waiting                     |
| Waiting ahead:       19                          |
| Notification status: Enabled                     |
| Counter:             Assigned when called        |
+--------------------------------------------------+
```

### 5.2 Customer Android Screen Map (`PROPOSED` vs `IMPLEMENTED`)

| Screen | Proposed Purpose (`Details.md` Section 8) | Current Codebase Status (`Android/SmartQueue`) |
|---|---|---|
| **Splash / Login / Registration** | Initialize app, authenticate universal account, create account | `IMPLEMENTED` (UI & local validation only): `SplashActivity` routes to `ProfileActivity`; `LoginActivity` & `RegisterActivity` have local validation + placeholder Toasts (no backend API). |
| **Home / Dashboard** | Active tokens summary, quick QR scanner access | `IMPLEMENTED` (partial UI): `MainActivity` (`activity_dashboard.xml`) launches `ScannerActivity` and `ProfileActivity`; History shows "coming next" Toast. |
| **QR Scanner** | Read short-lived dynamic QR credential via CameraX + ML Kit | `IMPLEMENTED` (local scan only): `ScannerActivity` uses CameraX `1.7.0` + ML Kit `17.3.0`; currently shows raw QR value in an `AlertDialog` without calling backend. |
| **Service Confirmation** | Verify branch, service, waiting count, active counters, and confirm join | `PROPOSED` (not yet created). |
| **Digital Token** | Live token display, waiting ahead, assigned counter, cancel option | `PROPOSED` (not yet created). |
| **Notifications** | Advance alerts, token call alerts, permission status & refresh | `PROPOSED` (not yet created). |
| **Token History** | Previous organization, service, date, and terminal status | `PROPOSED` (not yet created). |
| **Profile** | Manage account and notification preferences | `IMPLEMENTED` (local only): `ProfileActivity` saves name & contact in `SharedPreferences` via `ProfileManager`. |

### 5.3 Non-Smartphone (Walk-In) Customer Journey (`PROPOSED`)

1. Customer without a smartphone (or without the Android app) approaches the branch reception desk.
2. **Receptionist** selects the requested service queue in the Angular portal and issues a walk-in token.
3. Backend allocates the next number from the **same** daily sequence (`DailyQueueCounter` / `QueueDailySequences`) and places the token into the **same** FIFO queue.
4. Customer receives the token number verbally or via optional printed slip (`OPEN`), watches the **Live Token Display** in the waiting area, and proceeds to the assigned counter when called.

---

## 6. Staff Queue-Management Workflow & Public Displays

The Angular web application is designed as a single desktop-oriented codebase serving three organizational surfaces (`PROPOSED`; currently unimplemented):

### 6.1 Staff Counter Dashboard

- **Live Workspace:** Displays currently serving token, assigned counter status (`Open`/`Closed`), upcoming eligible `Waiting` tokens, total waiting count, completed/skipped totals, and queue state (`Active` or `Paused`).
- **One-Click Progression:** Exposes `Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`, and `Issue Walk-In` directly on the primary dashboard without deep navigation.
- **Safety & Error UX:** Disables duplicate in-flight submissions (idempotency + button lock) and renders actionable errors when a queue is empty, paused, closed, or unauthorized.

### 6.2 Public Displays (Monitor / TV Browser Mode)

| Display Type | Displayed Data (`PROPOSED`) | Strict Privacy & Access Rules |
|---|---|---|
| **Dynamic QR Display** | Organization/branch/service name, rotating QR code (30s interval), rotation countdown, queue availability status, current waiting count | Restricted to authenticated `DisplayClient` contexts; no customer data; QR contains no PII or DB connection strings. |
| **Live Token Display** | Currently serving / called token numbers and assigned counter identifiers, real-time SignalR sync (optional sound announcements post-MVP) | **Zero PII:** Never display customer full names, phone numbers, bank account numbers, or medical/diagnostic details. |

---

## 7. Organization Administration Workflow

Organization and Branch Administrators manage tenant configuration via the Angular Administration module (`PROPOSED`):

1. **Hierarchy Setup:** Create and activate/deactivate branches, departments (`OPEN` schema relationship), services, and queues.
2. **Counter & Staff Setup:** Define physical counters, map counters to one or more queues, onboard staff accounts, and assign scoped roles (`OrgAdmin`, `BranchAdmin`, `Receptionist`, `CounterStaff`).
3. **Queue Policy Configuration:** Configure service token prefixes (e.g., `D`, `G`, `S`), operating hours, display clients, advance notification thresholds (e.g., `10`, `5`, `2`), and customer absence grace periods (`OPEN`).
4. **Operational Controls:** Pause or resume queues during breaks/disruptions, monitor daily throughput statistics, and review operational audit logs.

---

## 8. Functional Requirements

Requirement identifiers link directly to [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md#5-requirements-traceability-matrix).

| ID | Category | Requirement Description | Source (`Details.md`) | Status |
|---|---|---|---|---|
| `FR-AUTH-001` | Auth & Identity | Universal customer registration and login usable across all participating organizations. | Sec 1, 8, 12 | `PROPOSED` / `OPEN` (OTP/phone verification `OPEN`) |
| `FR-AUTH-002` | Auth & Identity | JWT access and refresh token authentication for customers, staff, admins, and display clients. | Sec 2, 12, 13 | `PROPOSED` |
| `FR-AUTH-003` | Auth & Identity | Scoped Role-Based Access Control (`PlatformAdmin`, `OrgAdmin`, `BranchAdmin`, `Receptionist`, `CounterStaff`, `Customer`, `DisplayClient`). | Sec 11, 13 | `PROPOSED` |
| `FR-AUTH-004` | Auth & Identity | Server-side tenant context resolution and strict object-level authorization across organizations. | Sec 10, 12, 13 | `PROPOSED` |
| `FR-ORG-001` | Organization | CRUD management of Organizations, Branches, Departments, Services, Queues, and Counters. | Sec 3, 9, 11 | `PROPOSED` |
| `FR-ORG-002` | Organization | Configure service token prefixes, operating hours, notification thresholds, and grace periods. | Sec 5, 7, 9 | `PROPOSED` |
| `FR-ORG-003` | Organization | Manage staff memberships, counter assignments, and counter open/close sessions. | Sec 6, 9, 11 | `PROPOSED` |
| `FR-QR-001` | QR & Joining | Generate short-lived dynamic QR credentials scoped to organization, branch, and service queue, rotating every 30s. | Sec 4 | `PROPOSED` |
| `FR-QR-002` | QR & Joining | Validate QR credential (authenticity, server-time expiry, scope, revocation, queue availability) and issue a customer-bound, single-use 60s joining session. | Sec 4 | `PROPOSED` |
| `FR-QR-003` | QR & Joining | Allow multiple authenticated customers to scan the same live QR concurrently without invalidating each other's active sessions. | Sec 4 | `PROPOSED` |
| `FR-TOKEN-001` | Token Engine | Atomically allocate sequential daily token numbers per queue and organization business date (`Asia/Kathmandu`), starting at `001` with service prefix. | Sec 5 | `PROPOSED` |
| `FR-TOKEN-002` | Token Engine | Enforce one eligible active token per customer per queue and idempotent retry behavior (return existing token on duplicate submit). | Sec 5, 11 | `PROPOSED` |
| `FR-TOKEN-003` | Token Engine | Issue walk-in tokens via staff portal sharing the exact same queue, daily sequence, and FIFO rules as QR tokens. | Sec 3, 6, 9 | `PROPOSED` |
| `FR-TOKEN-004` | Token Engine | Provide customer active token view, eligible cancellation, and cross-organization token history. | Sec 5, 8, 12 | `PROPOSED` |
| `FR-QUEUE-001` | Queue Lifecycle | Support full token lifecycle transitions (`Waiting`, `Called`, `InService`, `Completed`, `Skipped`, `Cancelled`, `Expired`) with audit history. | Sec 6 | `PROPOSED` (`Expired`/skip/recall policies `OPEN`) |
| `FR-QUEUE-002` | Queue Lifecycle | Support multi-counter atomic `Call Next` and `Complete & Next` without double-assigning tokens across counters. | Sec 6 | `PROPOSED` |
| `FR-QUEUE-003` | Queue Lifecycle | Support staff `Start Service`, `Complete`, `Skip`, and auditable `Recall` operations. | Sec 6 | `PROPOSED` |
| `FR-QUEUE-004` | Queue Lifecycle | Support queue `Pause` and `Resume` and counter `Open` and `Close` capacity management. | Sec 6, 9 | `PROPOSED` |
| `FR-QUEUE-005` | Queue Lifecycle | Calculate waiting-ahead position from actual eligible `Waiting` tokens ahead (not arithmetic token difference). | Sec 7 | `PROPOSED` |
| `FR-RT-001` | Real-Time & Display | Broadcast post-commit SignalR events to authorized organization, branch, queue, counter, and customer/token groups. | Sec 7 | `PROPOSED` |
| `FR-RT-002` | Real-Time & Display | Recover authoritative state via REST upon SignalR reconnection and reject stale event revisions. | Sec 7, 8 | `PROPOSED` |
| `FR-NOTIFY-001` | Notifications | Register and manage customer FCM device tokens and log notification attempts/failures. | Sec 7, 11, 12 | `PROPOSED` |
| `FR-NOTIFY-002` | Notifications | Detect threshold crossings (`10`, `5`, `2` waiting ahead, `TokenCalled`, `QueuePaused`), deduplicate per token/threshold, and prioritize urgent alerts. | Sec 7 | `PROPOSED` |
| `FR-NOTIFY-003` | Notifications | Persist outbox records transactionally with queue state mutations and dispatch FCM with retries and invalid-token cleanup. | Sec 5, 7, 11 | `PROPOSED` |

---

## 9. Non-Functional Requirements

| ID | Category | Requirement Description | Source (`Details.md`) | Status |
|---|---|---|---|---|
| `NFR-SEC-001` | Security | Enforce HTTPS/TLS, secure password hashing, request validation, rate limiting, and secret management (no secrets in repo or QR codes). | Sec 4, 13 | `PROPOSED` |
| `NFR-SEC-002` | Security & Privacy | Enforce strict multi-tenant data isolation (application scope + DB constraints; RLS defense in depth `PROPOSED`) and zero PII on public displays or medical/financial data storage. | Sec 9, 10, 13 | `PROPOSED` |
| `NFR-CONC-001` | Concurrency | Guarantee zero duplicate token numbers and zero double-assigned counter calls under high simultaneous load via PostgreSQL transactions/locking. | Sec 5, 6, 15 | `PROPOSED` |
| `NFR-CONC-002` | Concurrency | Guarantee at-most-once consumption of `QueueJoinSessions` and idempotent token creation on client retries or concurrent multi-device requests. | Sec 5, 11, 15 | `PROPOSED` |
| `NFR-REL-001` | Reliability | PostgreSQL remains single source of truth; real-time/outbox events are never emitted for uncommitted transactions and survive backend restarts. | Sec 2, 5, 7, 14 | `PROPOSED` |
| `NFR-REL-002` | Reliability | Automated unit, integration, concurrency, and multi-tenancy test coverage (xUnit + Testcontainers) plus documented backup/restore drills. | Sec 14, 15 | `PROPOSED` |
| `NFR-USA-001` | Usability | Clear Android UX recovery for expired QR, revoked camera/notification permissions, offline/reconnect states, and non-guaranteed push caveats. | Sec 7, 8 | `PROPOSED` |
| `NFR-USA-002` | Usability | Low-friction desktop browser Angular UX for counter staff preventing double submissions and returning actionable errors. | Sec 9 | `PROPOSED` |

---

## 10. MVP Scope vs Excluded / Deferred Features

### 10.1 Included in MVP (`PROPOSED`)

| Area | Included Capabilities |
|---|---|
| **Customer (Android)** | Account auth (`OPEN` details), dynamic QR scan, branch/service confirmation, digital token card, live waiting-ahead status, FCM advance/call alerts, eligible cancellation, cross-org token history. |
| **Organization (Angular)** | Branches, departments (`OPEN` schema), services, counters, staff/scoped roles, rotating QR display, live public token display, staff queue actions (`Call Next`, `Start`, `Complete`, `Complete & Next`, `Skip`, `Recall`, `Pause`/`Resume`), walk-in issuance, basic queue statistics. |
| **Backend (ASP.NET Core + PostgreSQL)** | Multi-tenancy (`PROPOSED` shared DB), scoped RBAC, transactional token allocation, queue state machine, SignalR live updates, transactional outbox + FCM worker, audit logs, xUnit + Testcontainers test suite. |

### 10.2 Excluded / Deferred from MVP (`DEFERRED`)

The following capabilities from `Details.md` Sections 1, 7, 8, 9, 14, and 16 are explicitly **out of scope** for MVP:

- **Physical Presence Verification:** GPS geofencing, Bluetooth Low Energy (BLE) beacons, facial recognition.
- **Remote Joining:** Joining queues from home without scanning an on-premise dynamic QR.
- **Channels & Platforms:** iOS native app, app-free mobile web joining, SMS or WhatsApp notifications, dedicated physical kiosk hardware.
- **Advanced Intelligence & Scheduling:** AI wait-time prediction, user-selected return lead times, scheduled appointments, emergency medical triage / priority lanes.
- **Commercial & Enterprise Additions:** Online subscription payment gateways, billing automation, multilingual localization, advanced analytics, external queue-system adapters/integrations, microservices architecture, specialized sound announcement hardware.

> **Optional Baseline Wait-Time Estimate (`PROPOSED` / Post-Core):** If displayed in MVP or early iterations, wait-time prediction uses the transparent baseline formula:  
> `(preceding eligible waiting customers × average service duration) ÷ active open counters`  
> refined optionally by remaining active service time, counter capacity, and pauses. It must always be labeled as an **estimate**, never a guarantee (`Details.md` Section 7).

---

## 11. Pilot Acceptance Criteria & Commercial Context

### 11.1 Pilot Readiness & Acceptance Criteria (`PROPOSED`)

Pilot deployment requires a complete, verified end-to-end operational flow—not merely completed UI screens (`Details.md` Section 14):

1. Organizations, branches, services, queues, counters, and staff can be configured; scoped authorization and cross-tenant isolation tests pass.
2. Dynamic QR codes rotate automatically and support concurrent customer scans; repeated or retried requests never issue duplicate tokens.
3. Multiple counters call next safely without conflicts; staff can start, complete, skip, and recall tokens; walk-in tokens share the exact same queue and sequence.
4. Customers and public displays receive live SignalR updates; background FCM notification attempts, retries, and failures are processed durably via the outbox.
5. Client reconnection retrieves authoritative server state; historical token records survive business-date rollovers and backend restarts.
6. Critical state transitions and concurrency paths have automated test coverage, and PostgreSQL backup/restore procedures are documented and drilled.

### 11.2 Illustrative Commercial Context (`OPEN`)

`Details.md` Section 16 outlines an illustrative B2B SaaS subscription model (unvalidated against customer demand or hosting costs):

| Plan | Illustrative Monthly Price (NPR) | Target Segment | Status |
|---|---|---|---|
| **Basic** | 999 | Small clinics / service centers | `OPEN` (Unvalidated) |
| **Standard** | 2,499 | Medium organizations | `OPEN` (Unvalidated) |
| **Premium** | 4,999+ | Larger organizations | `OPEN` (Unvalidated) |
| **Enterprise** | Custom | Large institutions | `OPEN` (Unvalidated) |

Potential secondary revenue streams (setup, training, custom branding, hardware installation, support) and ownership/revenue-sharing terms remain `OPEN` (see [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md)).

---

## Related Documentation

- [Documentation Index](./README.md)
- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — Detailed hierarchy, QR rotation, concurrency, and queue state machine
- [03 — System Architecture](./03-system-architecture.md) — Modular monolith layers and client/backend architecture
- [05 — API & Integrations](./05-api-and-integrations.md) — Proposed REST endpoints, SignalR events, and FCM outbox
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — Delivery phases, open decisions, and requirement traceability
