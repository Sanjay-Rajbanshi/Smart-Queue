# 02 — Domain & Business Rules

> **Document Purpose:** Define SmartQueue's operational domain model, organizational hierarchy, dynamic QR joining protocol, concurrent token numbering rules, queue lifecycle state machine, multi-counter fairness, and edge-case behaviors.  
> **Primary Source:** [Details.md](./Details.md) Sections 3–7 and 13.  
> **Codebase Alignment Note:** Only an early 8-entity scaffold exists in `Backend/SmartQueue/SmartQueue.Domain/` (`IMPLEMENTED`), which diverges from the V2.0 domain rules documented here (`PROPOSED`). All discrepancies are explicitly noted.

---

## 1. Organization Hierarchy

SmartQueue models service delivery through a six-level organizational hierarchy (`PROPOSED`):

```text
Organization -> Branch -> Department -> Service -> Queue -> Counter
```

### 1.1 Hierarchy Entities & Relationships

| Level | Entity | Purpose & Examples | Relationships & Status |
|---|---|---|---|
| **1** | **Organization** | Top-level tenant representing a business or institution (e.g., *ABC Bank*, *City Diagnostic Center*). | Has many `Branches`, `StaffMemberships`, and `Roles`. Holds tenant configuration (`PROPOSED`). |
| **2** | **Branch** | Physical location where customers visit in person (e.g., *Kathmandu Branch*, *Pokhara Branch*). | Belongs to one `Organization`; has many `Departments`, `Services`, `Queues`, and `Counters`. *Note:* `Branch.cs` (`IMPLEMENTED`) currently holds `TimeZoneId`, whereas `Details.md` Sec 5 refers to organization timezone (`OPEN`). |
| **3** | **Department** | Logical grouping of services within a branch or organization (e.g., *Teller Operations*, *Outpatient OPD*, *Pathology Lab*). | `OPEN`: Exact cardinality between `Department`, `Service`, and `Branch` is not yet finalized in schema (`Details.md` Sec 3). Not present in existing domain scaffold. |
| **4** | **Service** | Customer-facing offering that visitors select or scan for (e.g., *Cash Deposit*, *General OPD*, *Sample Collection*). Defines display `TokenPrefix` (e.g., `D`, `G`, `S`). | Linked to a `Branch` (and optionally `Department` — `OPEN`) and to one or more `Queues` (`PROPOSED`). Existing `Service.cs` (`IMPLEMENTED`) links directly to `Branch` and owns tokens/QR codes without a separate `Queue` entity. |
| **5** | **Queue** | The ordered operational stream for a service at a branch on a business date; owns state (`Active`/`Paused`), daily sequence counters, and FIFO ordering. | Linked to a `Service` and `Branch`; served by one or more `Counters` (`PROPOSED`). Allows separating logical service configuration from physical queue execution. |
| **6** | **Counter** | Physical service desk or booth staffed by an operator (e.g., *Counter 01*, *Counter 02*). | Belongs to a `Branch`; mapped to eligible `Queues` via `CounterAssignments`; tracks live operational sessions (`CounterSessions`) (`PROPOSED`). |

### 1.2 Organization Hierarchy Diagram (`PROPOSED`)

```mermaid
flowchart TD
    PLATFORM["SmartQueue Platform (Global Customer Identity)"]
    ORG["Organization: ABC Bank (Tenant Boundary)"]
    BR1["Branch: Kathmandu"]
    BR2["Branch: Lalitpur"]
    DEPT1["Department: Retail Banking (OPEN cardinality)"]
    DEPT2["Department: Customer Care"]
    SVC1["Service: Cash Deposit (Prefix: D)"]
    SVC2["Service: Cash Withdrawal (Prefix: W)"]
    SVC3["Service: Account Inquiry (Prefix: A)"]
    Q1["Queue: KTM Cash Deposit Queue"]
    Q2["Queue: KTM Cash Withdrawal Queue"]
    C1["Counter 01 (Open)"]
    C2["Counter 02 (Open)"]
    C3["Counter 03 (Closed)"]

    PLATFORM --> ORG
    ORG --> BR1
    ORG --> BR2
    BR1 --> DEPT1
    BR1 --> DEPT2
    DEPT1 -.-> SVC1
    DEPT1 -.-> SVC2
    DEPT2 -.-> SVC3
    SVC1 --> Q1
    SVC2 --> Q2
    Q1 --> C1
    Q1 --> C2
    Q2 --> C3
```

### 1.3 Unresolved Hierarchy Questions (`OPEN`)

1. **Department–Service–Branch Coupling:** Can a `Department` exist once at the `Organization` level (shared across branches) or per `Branch`? And is `Service` strictly 1:1 with `Queue` per branch, or can multiple services feed one queue (or one service split into multiple queues)? Marked `OPEN` per `Details.md` Sec 3 & 16.
2. **Timezone Ownership:** `Details.md` Sec 5 states business dates follow the *organization timezone* (initially `Asia/Kathmandu`), while the existing `Branch.cs` entity defines `TimeZoneId` per branch. For multi-province or international expansion, branch-level timezone may be preferable, while `Asia/Kathmandu` applies to all Nepal pilot branches (`OPEN`).

---

## 2. Customer QR Workflow

SmartQueue uses a **two-stage credential model** (`QrCredential` -> `QueueJoinSession`) so that a single shared public QR display can serve dozens of arriving customers simultaneously without race conditions or screenshot replay (`PROPOSED`).

### 2.1 Core QR & Joining Rules (`PROPOSED`)

| Rule / Parameter | Proposed MVP Default | Rationale & Behavior |
|---|---|---|
| **QR Credential Scope** | `Organization` + `Branch` + `Service` + `Queue` | The QR identifies *which queue* to join—never a pre-allocated customer token. |
| **QR Rotation Interval** | Automatically renew every **30 seconds** | Limits utility of stale screenshots shared outside the branch. |
| **Shared Credential** | Multiple authenticated customers may scan the same QR | Scanning does *not* lock or consume the QR itself; concurrent arrivals scan freely. |
| **QR Display Context** | Physical monitor/TV or authorized staff screen | Accessed only by authenticated `DisplayClient` or authorized staff sessions; rate-limited. |
| **Payload Hygiene** | Short-lived signed or opaque token only | Must **never** embed customer PII, internal DB keys/connection strings, or staff secrets. |
| **Server-Side Validation** | Authenticity, server-time expiry, tenant/queue scope, revocation, queue availability | All checks rely strictly on **server UTC time**, never client device clocks. |
| **Joining Session (`QueueJoinSession`)** | Customer-bound, **single-use**, valid for **60 seconds** | Bridges scanning the QR and tapping **Confirm** on the Service Confirmation screen. |
| **Rotation Independence** | QR rotation does **not** invalidate active joining sessions | If Customer A scans at `t=28s` and the QR rotates at `t=30s`, Customer A's 60s `QueueJoinSession` remains valid until `t=88s`. |
| **Replay Protection** | Atomic single-consumption (`consumed_at IS NULL`) | Once Customer A confirms and receives a token, replaying that `QueueJoinSession` cannot issue a second token. |
| **Physical Presence Verification** | Not required in MVP (`DEFERRED`) | GPS geofencing and BLE beacons are explicitly out of MVP scope. |

### 2.2 Security Limitation of Dynamic QR

> **Known Trade-off (`Details.md` Sec 4):** Rotating QR codes every 30 seconds prevents reuse of old screenshots, **but a live QR photo or video stream shared remotely in real time can still be scanned by a remote user within the 30-second window**. Dynamic QR alone does not cryptographically prove physical presence; GPS/BLE verification is `DEFERRED` post-MVP.

### 2.3 Customer QR & Concurrent Joining Flow (`PROPOSED`)

```mermaid
sequenceDiagram
    autonumber
    participant Display as "QR Display (Angular)"
    participant API as "ASP.NET Core API"
    participant DB as "PostgreSQL"
    participant CustA as "Customer A (Android)"
    participant CustB as "Customer B (Android)"

    Display->>API: "GET /services/{serviceId}/qr (DisplayClient JWT)"
    API->>DB: "Persist QrCredential (30s TTL)"
    API-->>Display: "Return opaque/signed QR payload + countdown"

    par "Concurrent Scans of Same QR"
        CustA->>API: "POST /queue-join-sessions (QR payload, Customer A JWT)"
        API->>DB: "Validate QR (not expired/revoked) & queue open"
        API->>DB: "Create QueueJoinSession A (bound to Customer A, 60s TTL)"
        API-->>CustA: "Session A + branch, service, waiting count, active counters"
    and
        CustB->>API: "POST /queue-join-sessions (QR payload, Customer B JWT)"
        API->>DB: "Validate same QR (still valid)"
        API->>DB: "Create QueueJoinSession B (bound to Customer B, 60s TTL)"
        API-->>CustB: "Session B + branch, service, waiting count, active counters"
    end

    Note over Display,API: "At t=30s, Display rotates QR. Sessions A & B remain valid for their 60s TTL."

    CustA->>API: "POST /tokens (Session A, Idempotency-Key-A)"
    API->>DB: "Consume Session A + allocate D-025 atomically"
    API-->>CustA: "201 Created: Token D-025"

    CustA->>API: "Retry POST /tokens (Session A, Idempotency-Key-A)"
    API->>DB: "Detect idempotency key / consumed session"
    API-->>CustA: "200 OK: Return existing Token D-025 (no duplicate)"
```

---

## 3. Token Management & Concurrent Allocation

### 3.1 Token Numbering & Business Date Rules (`PROPOSED`)

| Rule | Specification | Details & Edge Cases |
|---|---|---|
| **Sequence Scope** | Independent per `(Queue, BusinessDate)` | Cash Deposit and Cash Withdrawal at the same branch have independent sequences; Kathmandu and Pokhara branches have independent sequences. |
| **Display Format** | `<ServicePrefix>-<ZeroPaddedSequence>` | Example: `D-025`, `G-045`. Zero-padded to at least 3 digits (expanding naturally past `999` to `1000`, etc.). |
| **Internal vs Display Identity** | Globally unique `UUID` internal `TokenId` | Display strings like `D-001` intentionally repeat on subsequent business dates and across branches; all APIs, SignalR groups, and DB relations key off `TokenId`. |
| **Daily Reset** | Starts at `001` on each new `BusinessDate` | Historical tokens remain immutable in storage. |
| **No Number Reuse** | Cancelled or skipped numbers are **never** reassigned | If `D-023` cancels, the next issued token is still `D-026`, preserving chronological auditability. |
| **Timestamps & Timezone** | Store all instants in **UTC**; compute `BusinessDate` in `Asia/Kathmandu` (UTC+05:45) | Prevents midnight UTC rollover (05:45 NPT) from resetting Nepali queues in the middle of the morning! |
| **Walk-In Parity** | Walk-in tokens use the exact same `QueueDailySequences` and FIFO stream | Ensures digital and physical visitors receive fair, interleaved service ordering. |

### 3.2 Concurrency, Active-Token Uniqueness & Idempotency (`PROPOSED`)

When multiple customers tap **Confirm** simultaneously, allocation order is decided strictly by **server-side database transaction serialization**, not by when each customer scanned the QR (network latency can vary):

1. **Transaction Boundary (`JoinQueue`):**
   - Validate customer identity, `QueueJoinSession` ownership/unconsumed status/expiry, queue availability (`IsActive` and accepting joins), and tenant scope.
   - Check idempotency key: if this exact request already succeeded, return the existing token immediately.
   - Enforce **one eligible active token per customer per queue**: if the customer already holds a `Waiting`, `Called`, or `InService` token in the target queue for today's business date, reject duplicate issuance (or return existing active token per API contract—never issue a second active token in the same queue).
   - *Note (`OPEN`):* Whether a single customer may hold simultaneous active tokens in **two different services/queues** (e.g., *Sample Collection* and *Billing*) remains `OPEN` (`Details.md` Sec 16).
   - Atomically increment `QueueDailySequences.LastNumber` for `(QueueId, BusinessDate)` via row lock / atomic `INSERT ... ON CONFLICT DO UPDATE`.
   - Insert `Tokens` record (`Status = Waiting`), insert initial `TokenStatusHistory`, mark `QueueJoinSession.ConsumedAt = NOW()`, and insert `OutboxMessages` in the **same PostgreSQL transaction**.
2. **Post-Commit Publication:** Only after PostgreSQL commits does the backend emit SignalR `TokenCreated` / `QueueUpdated` events and wake or allow the outbox worker to process FCM thresholds.

### 3.3 Concurrent Token Allocation Sequence (`PROPOSED`)

```mermaid
sequenceDiagram
    autonumber
    participant C1 as "Customer A"
    participant C2 as "Customer B"
    participant C3 as "Customer C"
    participant API as "Backend API (.NET 10)"
    participant DB as "PostgreSQL (ACID + Row Lock)"

    par "3 Simultaneous Confirmations"
        C1->>API: "POST /tokens (Session A)"
    and
        C2->>API: "POST /tokens (Session B)"
    and
        C3->>API: "POST /tokens (Session C)"
    end

    Note over API,DB: "Requests arrive concurrently; PostgreSQL serializes daily sequence row update."

    API->>DB: "TX1: Lock QueueDailySequences -> LastNumber = 25; Insert D-025; Consume Session A"
    DB-->>API: "TX1 Commit OK"
    API-->>C1: "D-025 (Issued once)"

    API->>DB: "TX2: Lock QueueDailySequences -> LastNumber = 26; Insert D-026; Consume Session B"
    DB-->>API: "TX2 Commit OK"
    API-->>C2: "D-026 (Issued once)"

    API->>DB: "TX3: Lock QueueDailySequences -> LastNumber = 27; Insert D-027; Consume Session C"
    DB-->>API: "TX3 Commit OK"
    API-->>C3: "D-027 (Issued once)"
```

---

## 4. Queue Lifecycle & State Machine

Staff actions at counters or reception are the **authoritative source of truth** for physical queue progression. Every state transition executes inside a database transaction, validates permissions and current state, appends a `TokenStatusHistory` record and `AuditLog`, and persists an `OutboxMessage` before emitting SignalR updates (`PROPOSED`).

### 4.1 Token Status Definitions (`PROPOSED`)

| Status | Meaning | Terminal? | Codebase Scaffold Status |
|---|---|---|---|
| `Waiting` | Token issued (via QR or walk-in) and eligible for `Call Next` in FIFO order. | No | `IMPLEMENTED` (`QueueTokenStatus.Waiting = 1`) |
| `Called` | Atomically assigned to a specific open counter; customer is summoned to approach. | No | `IMPLEMENTED` (`QueueTokenStatus.Called = 2`) |
| `InService` | Staff confirmed customer presence at counter; service is actively underway. | No | Naming divergence: scaffold enum uses `Serving = 3` (`QueueTokenStatus.Serving`) |
| `Completed` | Service finished by staff; token moves to history. | Yes | `IMPLEMENTED` (`QueueTokenStatus.Completed = 4`) |
| `Skipped` | Customer did not appear within grace period (`OPEN`); eligible for recall depending on policy (`OPEN`). **Never automatically marked `Completed`.** | Conditional (`OPEN`) | `IMPLEMENTED` (`QueueTokenStatus.Skipped = 5`) |
| `Cancelled` | Cancelled by customer (when eligible) or authorized staff before service. | Yes | `IMPLEMENTED` (`QueueTokenStatus.Cancelled = 6`) |
| `Expired` | Token expired due to unserved end-of-day closing or un-recalled skip timeout (`OPEN` rules). | Yes | Missing in scaffold enum (`PROPOSED` in `Details.md` Sec 6) |

### 4.2 Queue Lifecycle State Machine (`PROPOSED`)

```mermaid
stateDiagram-v2
    [*] --> Waiting : "JoinQueue or CreateWalkInToken"

    Waiting --> Called : "CallNext or CompleteAndNext (Counter assigned)"
    Waiting --> Cancelled : "Cancel (Customer or Staff)"
    Waiting --> Expired : "Closing / Overnight Expiry (OPEN policy)"

    Called --> InService : "StartService (Customer present)"
    Called --> Skipped : "Skip (Absent after grace period - OPEN)"
    Called --> Cancelled : "Cancel (Staff / Policy - OPEN)"
    Called --> Expired : "Closing / Overnight Expiry (OPEN policy)"

    Skipped --> Called : "Recall (Auditable operation, counter assigned - OPEN policy)"
    Skipped --> Cancelled : "Cancel (Staff - OPEN)"
    Skipped --> Expired : "Closing / Unrecalled Expiry (OPEN policy)"

    InService --> Completed : "Complete or CompleteAndNext"

    Completed --> [*]
    Cancelled --> [*]
    Expired --> [*]
```

### 4.3 Staff & Customer Operations (`PROPOSED`)

| Operation | Actor | Preconditions | Atomic Effect |
|---|---|---|---|
| **Open Counter** | `CounterStaff` / `BranchAdmin` | Counter belongs to staff's authorized branch; not already open by another staff session (unless takeover rules apply). | Opens `CounterSession`; counter begins accepting assignments. |
| **Close Counter** | `CounterStaff` / `BranchAdmin` | Counter is open. Should handle any active `Called`/`InService` token safely before closing (`OPEN` whether closing is blocked while token `InService`). | Closes `CounterSession`; reduces active counter capacity; triggers `CounterStatusChanged`. |
| **Call Next** | `CounterStaff` | Counter has an open `CounterSession`, no other token actively `Called`/`InService` at that counter, and target queue is not `Paused`. | Atomically selects lowest-sequence `Waiting` token (`FOR UPDATE SKIP LOCKED`), sets `Status = Called`, sets `CounterId`, `CalledAt`. Returns explicit empty-queue response if none waiting. |
| **Start Service** | `CounterStaff` | Token is `Called` and assigned to this counter; customer is physically present. | Transitions `Called -> InService`; records `ServiceStartedAt`. |
| **Complete** | `CounterStaff` | Token is `InService` at this counter. | Transitions `InService -> Completed`; frees counter capacity. |
| **Complete & Next** | `CounterStaff` | Token is `InService` at this counter. | **Single atomic transaction:** marks current token `Completed` AND calls next eligible `Waiting` token (if any) to `Called` on the same counter. If queue is empty, completes current token and returns empty-next indicator. |
| **Skip** | `CounterStaff` | Token is `Called` at this counter and customer is absent after configurable grace period (`OPEN`). | Transitions `Called -> Skipped`; clears active counter lock so counter can call next. |
| **Recall** | `CounterStaff` | Token is `Skipped` (subject to `OPEN` recall/reinsertion limits and counter capacity). | Auditable operation transitioning `Skipped -> Called` and assigning an open counter (`TokenRecalled`). Recall is an operation/audit event, not a separate permanent status (`Details.md` Sec 6). |
| **Cancel** | `Customer` or `Receptionist`/`Admin` | Token is in an eligible pre-service state (`Waiting`, or `Called` depending on `OPEN` cancellation rules). | Transitions to `Cancelled`; recomputes waiting positions for remaining tokens. |
| **Pause / Resume** | `BranchAdmin` / Authorized Staff | Queue exists in authorized branch. | Sets queue `IsPaused = true/false`; `Pause` stops new `Call Next` progression (and optionally joining per config) and emits `QueuePaused` + customer interruption alerts. |

### 4.4 Invalid State Transitions (Must Be Rejected)

| Attempted Transition | Why Invalid | Expected Backend Behavior |
|---|---|---|
| `Waiting -> InService` or `Waiting -> Completed` | Skips `Called` / physical verification. | Reject with `409 Conflict` / domain rule error. |
| `Completed -> *` | `Completed` is immutable terminal history. | Reject with `409 Conflict`. |
| `Cancelled -> *` or `Expired -> *` | Terminal outcomes cannot re-enter active queue. | Reject with `409 Conflict`. |
| `Skipped -> Completed` | Absent customers were never served (`Details.md` Sec 6: *"Skipped tokens are never automatically marked completed"*). | Reject with `409 Conflict`. |
| `Called (Counter 01) -> InService (Counter 02)` | Token is actively locked to Counter 01. | Reject with `403 Forbidden` or `409 Conflict`. |
| `InService -> Cancelled` | Customer is already actively being served at the counter. | Reject with `409 Conflict`. |

---

## 5. Multiple Counters, Fairness & Waiting Position

### 5.1 Multi-Counter Assignment Rules (`PROPOSED`)

A single queue (e.g., *Cash Deposit*) can be served concurrently by multiple counters (e.g., *Counter 01* and *Counter 02*):

- **Distinct Token Guarantee:** Concurrent `Call Next` requests from Counter 01 and Counter 02 must **never** assign the same token to two counters. PostgreSQL row-level locking (`FOR UPDATE SKIP LOCKED`) ensures Counter 01 receives `D-025` while Counter 02 simultaneously receives `D-026`.
- **Single Active Token per Counter:** A counter cannot concurrently hold multiple `Called` or `InService` tokens for itself unless an explicit multi-slot policy were ever introduced (out of MVP scope).
- **FIFO Fairness:** Walk-in tokens and QR tokens enter the same queue and are ordered strictly by `(BusinessDate, SequenceNumber)` (`Waiting` status).

### 5.2 Multiple-Counter Workflow Diagram (`PROPOSED`)

```mermaid
sequenceDiagram
    autonumber
    participant S1 as "Staff (Counter 01)"
    participant S2 as "Staff (Counter 02)"
    participant API as "Backend API"
    participant DB as "PostgreSQL"
    participant RT as "SignalR + Public Display"

    Note over DB: "Waiting tokens in Queue Q1: D-025, D-026, D-027"

    par "Concurrent Call-Next"
        S1->>API: "POST /counters/C1/call-next"
        API->>DB: "SELECT Waiting ORDER BY seq LIMIT 1 FOR UPDATE SKIP LOCKED -> Locks D-025"
        DB-->>API: "D-025 -> Called (Counter 01)"
        API-->>S1: "200 OK: Serving/Called D-025"
        API->>RT: "Emit TokenCalled (D-025 -> Counter 01) + QueueUpdated"
    and
        S2->>API: "POST /counters/C2/call-next"
        API->>DB: "SELECT Waiting ORDER BY seq LIMIT 1 FOR UPDATE SKIP LOCKED -> Skips locked D-025, locks D-026"
        DB-->>API: "D-026 -> Called (Counter 02)"
        API-->>S2: "200 OK: Serving/Called D-026"
        API->>RT: "Emit TokenCalled (D-026 -> Counter 02) + QueueUpdated"
    end

    S1->>API: "POST /tokens/{D-025}/start"
    API->>DB: "D-025: Called -> InService"
    API->>RT: "Emit ServiceStarted (D-025)"

    S2->>API: "POST /tokens/{D-026}/skip (Customer absent)"
    API->>DB: "D-026: Called -> Skipped (Counter 02 freed)"
    API->>RT: "Emit TokenSkipped (D-026) + QueueUpdated"

    S2->>API: "POST /counters/C2/call-next"
    API->>DB: "Locks D-027 -> Called (Counter 02)"
    API->>RT: "Emit TokenCalled (D-027 -> Counter 02)"
```

### 5.3 Waiting-Ahead Position Calculation (`PROPOSED`)

Queue position **must be calculated by counting actual eligible `Waiting` tokens ahead**, never by subtracting token numbers (`Details.md` Sec 7).

#### Worked Example (`Details.md` Sec 7)

Assume the Cash Deposit queue currently has the following state for today's business date:

| Token | Status | Counts as Waiting Ahead of `D-025`? | Reason |
|---|---|---|---|
| `D-021` | `Cancelled` | No | Terminal; no longer waiting. |
| `D-022` | `InService` | No | Currently being served at a counter (active service tracked separately). |
| `D-023` | `Skipped` | No | Absent/skipped; not in active `Waiting` stream. |
| `D-024` | `Waiting` | **Yes (1)** | Eligible `Waiting` token with lower sequence number (`24 < 25`). |
| `D-025` | `Waiting` | *Self* | Target customer token. |

- **Naive Arithmetic (WRONG):** `25 - 22 = 3` (inaccurate because `D-023` is skipped and `D-022` is already in service).
- **Authoritative Calculation (CORRECT):** `COUNT(*) WHERE queue_id = Q1 AND business_date = Today AND status = 'Waiting' AND sequence_number < 25` = **1 waiting ahead**.

---

## 6. Operational Edge Cases & Open Policy Boundaries

### 6.1 Documented Edge Cases (`PROPOSED`)

| Scenario | Expected System Behavior |
|---|---|
| **Expired QR scanned** | Reject QR validation with explicit error (`QR_EXPIRED`); prompt customer to scan the newly rotated QR on the display. |
| **Duplicate confirm / multi-device join** | Idempotency key returns original token; active-token constraint blocks issuing a second token in the same queue. |
| **Queue empty on `Call Next`** | Return explicit non-error or structured empty-queue response (`No waiting tokens available`) without mutating state. |
| **Queue paused when customer joins or staff calls next** | `Call Next` is blocked while paused (`QUEUE_PAUSED`); join behavior while paused is configurable/explicitly communicated to customer. |
| **Staff closes counter mid-day** | Active counter capacity decrements; waiting customers remain in queue and wait-time estimates adjust automatically. |
| **Backend restart mid-day** | All committed tokens, daily sequences, and pending `OutboxMessages` survive in PostgreSQL; clients reconnect via SignalR and resync via REST. |
| **Business-date midnight rollover** | New day in `Asia/Kathmandu` starts a fresh sequence at `001`; historical tokens from prior dates remain queryable in history. |
| **Cross-tenant API access** | Denied (`403 Forbidden` / `404` per policy) and recorded in `AuditLogs`. |

### 6.2 Intentionally Open Policies (`OPEN` — Do Not Invent)

Per `Details.md` Sections 6, 13, and 16, the following operational policies are **unresolved** and tracked in [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md#2-open-decision-register-open):

- **Grace Period (`OD-05`):** Exact duration (e.g., 2 minutes vs 5 minutes) a staff member must wait after `Call Next` before `Skip` is permitted.
- **Skip, Recall & Reinsertion (`OD-06`):** How many times a `Skipped` token may be recalled, whether recalled tokens return immediately (`Called`) or re-enter `Waiting` with a penalty offset, and when an unrecalled skipped token expires.
- **Cancellation Rules (`OD-07`):** Whether customers may cancel after transitioning to `Called`, or only while `Waiting`.
- **Queue Closing & Overnight Handling (`OD-08`):** What happens to remaining `Waiting`/`Called`/`Skipped` tokens when operating hours end or midnight passes (auto-`Expired` vs carried over vs staff bulk-close).
- **Priority Rules (`OD-09`):** Whether non-emergency priority categories (e.g., senior citizens/pregnant visitors) are supported post-pilot; emergency medical triage is explicitly excluded from MVP.
- **Simultaneous Active Tokens (`OD-03`):** Whether a customer can hold active tokens across *multiple different services/branches* at the same time.

---

## Related Documentation

- [01 — Product Requirements](./01-product-requirements.md) — User journeys and functional requirements
- [03 — System Architecture](./03-system-architecture.md) — Use cases implementing these domain rules
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — Relational schema, constraints, and PostgreSQL locking SQL
- [05 — API & Integrations](./05-api-and-integrations.md) — REST contracts and SignalR events for each lifecycle transition
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — Full `OPEN` policy register (`OD-01`–`OD-12`)
