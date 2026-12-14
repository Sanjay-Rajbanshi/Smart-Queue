# 05 — API Contracts, SignalR & Integrations

> **Document Purpose:** Specify the REST API conventions and endpoints, SignalR real-time hub contracts, Firebase Cloud Messaging (FCM) delivery rules, and the Transactional Outbox pattern (`PROPOSED`).  
> **Primary Source:** [Details.md](./Details.md) Sections 7, 12, and 13.  
> **Implementation Status Warning:** Only `GET /api/health` is currently `IMPLEMENTED` in `Backend/SmartQueue/SmartQueue/Controllers/HealthController.cs`. **All other REST routes, SignalR hubs, and FCM/Outbox integrations documented below are `PROPOSED` contracts pending team review prior to client integration.**

---

## 1. REST API Conventions (`PROPOSED`)

| Convention | Proposed Standard |
|---|---|
| **Base Path & Versioning** | `Details.md` Sec 12 lists routes relative to `/api/...`. For production stability, URL or header versioning (e.g., `/api/v1/...` or `api-version` header) is `PROPOSED` before Android/Angular integration; routes below use `/api/...` matching `Details.md` Sec 12. |
| **DTOs & Serialization** | Strict `camelCase` JSON request/response DTOs; never expose domain entities or EF Core models directly. All timestamps in ISO-8601 UTC (`2026-12-14T08:15:00Z`); business dates in `YYYY-MM-DD`. |
| **Authentication Header** | `Authorization: Bearer <JWT_ACCESS_TOKEN>` (synthetic placeholder). |
| **Idempotency** | Mutating creation/transition endpoints (`POST /tokens`, `POST /counters/{counterId}/call-next`, `POST /queues/{queueId}/walk-in-tokens`) accept `Idempotency-Key: <UUID>` header so network retries return the original outcome without duplicate side effects. |
| **Pagination** | List endpoints (`/tokens/history`, `/notifications`, admin lists) support `?page=1&pageSize=20` (max `pageSize=100`) returning `{ items, page, pageSize, totalCount, hasMore }`. |
| **Error Handling** | Standard RFC 7807 `application/problem+json` response with machine-readable `errorCode`, `title`, `status`, `detail`, `traceId`, and optional `errors` dictionary for validation failures. |
| **OpenAPI** | Generated via `Microsoft.AspNetCore.OpenApi` (`IMPLEMENTED` in Development via `MapOpenApi()`). |

### Standard Error Response Envelope (`PROPOSED`)

```json
{
  "type": "https://smartqueue.example/errors/qr-expired",
  "title": "QR credential expired",
  "status": 410,
  "detail": "The scanned QR code has expired. Please scan the current code on the display.",
  "errorCode": "QR_EXPIRED",
  "traceId": "00-9f8e7d6c5b4a3210-01"
}
```

### Standard HTTP Status Codes

- `200 OK`: Query succeeded or idempotent retry returned existing resource.
- `201 Created`: New resource (`Token`, `QueueJoinSession`, `Branch`, etc.) created.
- `204 No Content`: Successful action with no response body (e.g., `DELETE /devices/{deviceId}`).
- `400 Bad Request` / `422 Unprocessable Entity`: FluentValidation input error.
- `401 Unauthorized`: Missing, malformed, or expired JWT.
- `403 Forbidden`: Valid JWT, but caller lacks role/scope or attempted cross-tenant access.
- `404 Not Found`: Resource does not exist or is hidden across tenant boundary.
- `409 Conflict`: Invalid token state transition, duplicate active token in queue, or counter already occupied.
- `410 Gone`: Expired QR credential or expired/consumed `QueueJoinSession`.
- `429 Too Many Requests`: Rate limit exceeded.

---

## 2. REST API Endpoints

### 2.1 System Health (`IMPLEMENTED`)

#### `GET /api/health`
- **Purpose:** Verify API availability and server UTC clock.
- **Auth:** Anonymous (`AllowAnonymous`).
- **Response (`200 OK` — verified in `HealthController.cs`):**
  ```json
  {
    "status": "Healthy",
    "message": "SmartQueue API is running successfully.",
    "serverTime": "2026-12-14T16:45:00Z"
  }
  ```

---

### 2.2 Authentication (`PROPOSED`)

> Note: Exact customer registration contact verification (email vs Nepal phone + OTP) remains `OPEN` (`OD-02`).

#### `POST /api/auth/register`
- **Purpose:** Register a new universal customer user account.
- **Auth:** Anonymous (rate-limited).
- **Request:**
  ```json
  {
    "fullName": "Aarav Shrestha",
    "email": "aarav@example.com",
    "phoneNumber": "+9779800000000",
    "password": "<PLAIN_PASSWORD_IN_TLS_ONLY>"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "userId": "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
    "fullName": "Aarav Shrestha",
    "accessToken": "<JWT_ACCESS_TOKEN>",
    "refreshToken": "<OPAQUE_REFRESH_TOKEN>",
    "expiresAt": "2026-12-14T17:00:00Z"
  }
  ```
- **Validation Rules:** `fullName` required (2–120 chars); valid email and/or E.164 phone; password meets ASP.NET Core Identity complexity policy.
- **Errors:** `400` validation error, `409` (`ACCOUNT_ALREADY_EXISTS`), `429` rate limit.

#### `POST /api/auth/login`
- **Purpose:** Authenticate customer, staff, admin, or display account and issue JWT + refresh token.
- **Auth:** Anonymous (rate-limited).
- **Request:**
  ```json
  {
    "identifier": "aarav@example.com",
    "password": "<PLAIN_PASSWORD_IN_TLS_ONLY>"
  }
  ```
- **Response (`200 OK`):** Same token payload as `/auth/register`, plus `roles` and `staffMemberships` (for organizational users).
- **Errors:** `401` (`INVALID_CREDENTIALS`), `423` account locked out, `429` rate limit.

#### `POST /api/auth/refresh`
- **Purpose:** Exchange a valid refresh token for a rotated access/refresh token pair.
- **Auth:** Anonymous with valid refresh token (rate-limited).
- **Request:** `{ "refreshToken": "<OPAQUE_REFRESH_TOKEN>" }`
- **Response (`200 OK`):** New `{ "accessToken": "<NEW_JWT>", "refreshToken": "<NEW_REFRESH>", "expiresAt": "..." }`.
- **Validation / Errors:** `400` missing token, `401` (`INVALID_OR_EXPIRED_REFRESH_TOKEN`).

#### `GET /api/auth/me`
- **Purpose:** Retrieve authenticated user's identity, profile, and scoped organizational memberships.
- **Auth:** Authenticated (`Customer`, Staff, Admin, or `DisplayClient`).
- **Response (`200 OK`):**
  ```json
  {
    "userId": "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
    "fullName": "Aarav Shrestha",
    "email": "aarav@example.com",
    "memberships": []
  }
  ```
- **Errors:** `401` unauthenticated.

---

### 2.3 QR Credentials & Joining Sessions (`PROPOSED`)

#### `GET /api/services/{serviceId}/qr`
- **Purpose:** Issue/fetch the current short-lived dynamic QR credential (30s rotation) for a service's display screen.
- **Auth:** `DisplayClient`, `BranchAdmin`, `OrgAdmin`, or authorized `Staff` scoped to `{serviceId}`'s branch/organization. **Never** allow unauthenticated or cross-tenant scraping.
- **Response (`200 OK`):**
  ```json
  {
    "qrCredentialId": "a1b2c3d4-0000-4000-8000-000000000001",
    "serviceId": "s1111111-1111-4111-8111-111111111111",
    "queueId": "q2222222-2222-4222-8222-222222222222",
    "organizationName": "ABC Bank",
    "branchName": "Kathmandu",
    "serviceName": "Cash Deposit",
    "qrPayload": "<SIGNED_OR_OPAQUE_QR_CREDENTIAL>",
    "issuedAt": "2026-12-14T08:00:00Z",
    "expiresAt": "2026-12-14T08:00:30Z",
    "rotationSeconds": 30,
    "waitingCount": 19,
    "isQueueAvailable": true
  }
  ```
- **Validation / Errors:** Valid `serviceId` GUID within tenant scope; `403` cross-tenant/unauthorized role, `404` service not found, `429` rate limit.

#### `POST /api/queue-join-sessions`
- **Purpose:** Validate a scanned dynamic QR payload and create a customer-bound, single-use, 60-second `QueueJoinSession` returning queue preview details.
- **Auth:** `Customer` (authenticated JWT).
- **Request:**
  ```json
  {
    "qrPayload": "<SIGNED_OR_OPAQUE_QR_CREDENTIAL>"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "joinSessionId": "js999999-9999-4999-8999-999999999999",
    "expiresAt": "2026-12-14T08:01:12Z",
    "organizationName": "ABC Bank",
    "branchName": "Kathmandu",
    "serviceName": "Cash Deposit",
    "queueId": "q2222222-2222-4222-8222-222222222222",
    "waitingCount": 19,
    "activeCounterCount": 2,
    "isPaused": false
  }
  ```
- **Validation Rules:** `qrPayload` required, non-empty, verified signature/lookup against `QrCredentials`, `expiresAt > serverUtcNow`, `revokedAt == null`, queue active.
- **Errors:** `400` malformed payload, `409` (`QUEUE_UNAVAILABLE` / `ALREADY_IN_QUEUE`), `410` (`QR_EXPIRED` / `QR_REVOKED`), `429` rate limit.

---

### 2.4 Customer Tokens & Walk-In Issuance (`PROPOSED`)

#### `POST /api/tokens`
- **Purpose:** Consume the customer's `QueueJoinSession` atomically and issue a digital token.
- **Auth:** `Customer`. Requires `Idempotency-Key` header.
- **Request:**
  ```json
  {
    "joinSessionId": "js999999-9999-4999-8999-999999999999"
  }
  ```
- **Response (`201 Created`, or `200 OK` on idempotent retry):**
  ```json
  {
    "tokenId": "t5555555-5555-4555-8555-555555555555",
    "displayNumber": "D-025",
    "sequenceNumber": 25,
    "businessDate": "2026-12-14",
    "status": "Waiting",
    "organizationName": "ABC Bank",
    "branchName": "Kathmandu",
    "serviceName": "Cash Deposit",
    "queueId": "q2222222-2222-4222-8222-222222222222",
    "waitingAheadCount": 19,
    "assignedCounterName": null,
    "issuedAt": "2026-12-14T08:00:25Z",
    "revision": 142
  }
  ```
- **Validation Rules:** Valid `joinSessionId` belonging to authenticated customer, unconsumed, unexpired (`expiresAt > NOW()`), queue active; customer has no existing active token in this queue.
- **Errors:** `403` session belongs to another customer, `409` (`ACTIVE_TOKEN_ALREADY_EXISTS` / `QUEUE_PAUSED`), `410` (`JOIN_SESSION_EXPIRED` / `JOIN_SESSION_CONSUMED`).

#### `POST /api/queues/{queueId}/walk-in-tokens` *(Admin/Walk-In Endpoint)*
- **Purpose:** Issue a walk-in token for a customer without a smartphone on the exact same queue sequence (`Details.md` Sec 12 notes adding walk-in endpoints during contract design).
- **Auth:** `Receptionist`, `BranchAdmin`, or `OrgAdmin` scoped to `{queueId}`'s branch/org. Accepts `Idempotency-Key`.
- **Request:** `{ "notes": "Optional non-PII desk reference" }`
- **Response (`201 Created`):** Same token DTO (`displayNumber`: `"D-026"`, `sourceChannel`: `"WalkIn"`).
- **Errors:** `403` out-of-scope, `404` queue not found, `409` (`QUEUE_CLOSED` or `QUEUE_PAUSED` per policy).

#### `GET /api/tokens/{tokenId}`
- **Purpose:** Fetch authoritative live state for a specific token (used on screen load and SignalR reconnect).
- **Auth:** Token owner (`Customer`) OR scoped `Staff`/`Admin` in that token's organization.
- **Response (`200 OK`):** Token DTO including `status`, `waitingAheadCount`, `assignedCounterName`, `revision`, and `estimatedWaitMinutes` (nullable baseline estimate).
- **Errors:** `403` / `404` unauthorized or not found.

#### `GET /api/tokens/my-active`
- **Purpose:** Retrieve all active (`Waiting`, `Called`, `InService`) tokens held by the authenticated customer across organizations.
- **Auth:** `Customer`.
- **Response (`200 OK`):** `{ "items": [ /* array of Token DTOs */ ] }`.

#### `GET /api/tokens/history`
- **Purpose:** Retrieve paginated past tokens (`Completed`, `Cancelled`, `Expired`, `Skipped`) for the authenticated customer across organizations.
- **Auth:** `Customer`. Query: `?page=1&pageSize=20`.
- **Response (`200 OK`):** Paginated `{ items, page, pageSize, totalCount, hasMore }`.

#### `POST /api/tokens/{tokenId}/cancel`
- **Purpose:** Cancel an eligible active token (`Waiting`, or `Called` depending on `OD-07`).
- **Auth:** Token owner (`Customer`) OR scoped `Receptionist`/`BranchAdmin`/`OrgAdmin`.
- **Request:** `{ "reason": "Customer leaving" }` (optional).
- **Response (`200 OK`):** Updated token DTO with `status: "Cancelled"`.
- **Errors:** `403` not owner/staff, `409` (`INVALID_STATE_TRANSITION` e.g. already `InService` or `Completed`).

---

### 2.5 Queue Management (`PROPOSED`)

#### `GET /api/queues/{queueId}`
- **Purpose:** Retrieve authoritative queue snapshot (for staff dashboard, public live board, and SignalR reconnect recovery).
- **Auth:** Scoped `Staff`, `Admin`, or `DisplayClient` (restricted public projection for displays—zero PII).
- **Response (`200 OK`):**
  ```json
  {
    "queueId": "q2222222-2222-4222-8222-222222222222",
    "branchName": "Kathmandu",
    "serviceName": "Cash Deposit",
    "businessDate": "2026-12-14",
    "isPaused": false,
    "revision": 145,
    "waitingCount": 19,
    "completedToday": 12,
    "skippedToday": 2,
    "activeCounters": [
      { "counterId": "c1...", "counterName": "Counter 01", "currentToken": "D-022", "tokenStatus": "InService" },
      { "counterId": "c2...", "counterName": "Counter 02", "currentToken": "D-024", "tokenStatus": "Called" }
    ],
    "upcomingWaiting": [
      { "tokenId": "t5...", "displayNumber": "D-025", "issuedAt": "2026-12-14T08:00:25Z" }
    ]
  }
  ```

#### `POST /api/queues/{queueId}/pause` & `POST /api/queues/{queueId}/resume`
- **Purpose:** Temporarily pause or resume queue progression.
- **Auth:** `BranchAdmin`, `OrgAdmin`, or authorized staff with `queue:pause` permission scoped to branch.
- **Request:** `{ "reason": "System maintenance" }` (optional for pause; empty `{}` for resume).
- **Response (`200 OK`):** `{ "queueId": "...", "isPaused": true, "revision": 146 }`.
- **Errors:** `403` unauthorized, `409` already paused/active.

---

### 2.6 Counter Operations (`PROPOSED`)

#### `POST /api/counters/{counterId}/open` & `POST /api/counters/{counterId}/close`
- **Purpose:** Open a counter session for the authenticated staff member or close an active session.
- **Auth:** `CounterStaff`, `BranchAdmin`, or `OrgAdmin` scoped to counter's branch.
- **Request:** `{}` (or optional queue assignment override if permitted).
- **Response (`200 OK`):** `{ "counterId": "...", "sessionId": "...", "status": "Open", "openedAt": "..." }`.
- **Errors:** `409` (`COUNTER_ALREADY_OPEN`, `COUNTER_HAS_ACTIVE_TOKEN` on close if blocked by policy).

#### `POST /api/counters/{counterId}/call-next`
- **Purpose:** Atomically assign the next eligible `Waiting` token (`FOR UPDATE SKIP LOCKED`) to this counter.
- **Auth:** `CounterStaff` (with active session on `{counterId}`) or authorized supervisor. Accepts `Idempotency-Key`.
- **Request:** `{ "queueId": "q2222222-..." }` (optional if counter serves one queue; required if counter serves multiple queues).
- **Response (`200 OK`):**
  ```json
  {
    "called": true,
    "token": {
      "tokenId": "t5555555-5555-4555-8555-555555555555",
      "displayNumber": "D-025",
      "status": "Called",
      "counterId": "c2...",
      "counterName": "Counter 02",
      "calledAt": "2026-12-14T08:12:00Z"
    },
    "queueRevision": 147
  }
  ```
  *When queue is empty (`200 OK`):* `{ "called": false, "token": null, "message": "No waiting tokens available.", "queueRevision": 147 }`.
- **Errors:** `403` unauthorized counter, `409` (`COUNTER_NOT_OPEN`, `COUNTER_BUSY`, `QUEUE_PAUSED`).

#### `POST /api/counters/{counterId}/complete-and-next`
- **Purpose:** Atomically mark the counter's current `InService` token as `Completed` and immediately `Call Next` eligible token in one transaction.
- **Auth:** `CounterStaff` operating `{counterId}`. Accepts `Idempotency-Key`.
- **Request:** `{ "queueId": "q2222222-..." }`.
- **Response (`200 OK`):** `{ "completedTokenId": "...", "nextCalled": true, "nextToken": { ... }, "queueRevision": 148 }`.
- **Errors:** `409` no `InService` token at this counter.

---

### 2.7 Staff Token Actions (`PROPOSED`)

| Endpoint | Purpose | Auth Scope | Key Errors |
|---|---|---|---|
| `POST /api/tokens/{tokenId}/start` | Confirm customer presence; transition `Called -> InService`. | `CounterStaff` owning assigned counter. | `409` (`INVALID_STATE_TRANSITION`, wrong counter). |
| `POST /api/tokens/{tokenId}/complete` | Finish service; transition `InService -> Completed`. | `CounterStaff` owning assigned counter. | `409` (`INVALID_STATE_TRANSITION`). |
| `POST /api/tokens/{tokenId}/skip` | Mark absent customer `Called -> Skipped` (enforces grace period `OD-05`). | `CounterStaff` owning assigned counter. | `409` (`GRACE_PERIOD_NOT_ELAPSED` or invalid state). |
| `POST /api/tokens/{tokenId}/recall` | Auditable operation recalling `Skipped -> Called` onto an open counter (`OD-06`). | `CounterStaff` / `BranchAdmin`. | `409` (`RECALL_LIMIT_EXCEEDED`, counter busy, or invalid state). |

**Representative Request & Response (`POST /api/tokens/{tokenId}/skip`):**
- Request: `{ "reason": "Customer did not arrive within grace period" }`
- Response (`200 OK`): `{ "tokenId": "t5...", "displayNumber": "D-025", "status": "Skipped", "skippedAt": "2026-12-14T08:15:00Z", "queueRevision": 149 }`

---

### 2.8 Organization Administration (`PROPOSED`)

`Details.md` Sec 12 specifies adding administration endpoints during contract design (`OrgAdmin`, `BranchAdmin`, `PlatformAdmin` scoped):

- `POST /api/admin/organizations` (`PlatformAdmin`) — Onboard new tenant organization.
- `GET/POST/PUT /api/admin/branches` (`OrgAdmin`) — Manage branches and operating hours.
- `GET/POST/PUT /api/admin/departments` (`OrgAdmin` / `BranchAdmin`) — Manage departments (`OD-04`).
- `GET/POST/PUT /api/admin/services` & `/api/admin/queues` (`OrgAdmin` / `BranchAdmin`) — Configure prefixes, thresholds (`[10, 5, 2]`), grace periods.
- `GET/POST/PUT /api/admin/counters` & `/api/admin/counters/{counterId}/assignments` (`BranchAdmin`) — Manage counters and queue mappings.
- `GET/POST/DELETE /api/admin/staff-memberships` (`OrgAdmin` / `BranchAdmin`) — Assign scoped staff roles (`CounterStaff`, `Receptionist`, `BranchAdmin`).

---

### 2.9 Devices & Notifications (`PROPOSED`)

#### `POST /api/devices`
- **Purpose:** Register or refresh an Android FCM device token for the authenticated customer.
- **Auth:** `Customer`.
- **Request:** `{ "platform": "Android", "fcmToken": "<FCM_REGISTRATION_TOKEN>", "deviceIdentifier": "pixel-7-uuid" }`
- **Response (`200 OK` / `201 Created`):** `{ "deviceId": "d1...", "isActive": true, "updatedAt": "2026-12-14T08:00:00Z" }`
- **Validation:** `platform` must be `"Android"` in MVP; `fcmToken` required (non-empty).

#### `DELETE /api/devices/{deviceId}`
- **Purpose:** Deactivate/unregister a device token (e.g., on customer logout).
- **Auth:** Device owner (`Customer`).
- **Response (`204 No Content`)**; `403`/`404` if not owned by caller.

#### `GET /api/notifications`
- **Purpose:** Fetch paginated in-app notification log history for the authenticated customer (`?page=1&pageSize=20`).
- **Auth:** `Customer`.
- **Response (`200 OK`):** Paginated list of `{ notificationId, tokenId, displayNumber, notificationType, message, status, createdAt }`.

---

## 3. SignalR Real-Time Communication (`PROPOSED`)

### 3.1 Connection Lifecycle & Group Authorization

- **Hub Endpoint:** `wss://<host>/hubs/queue` (`PROPOSED`).
- **Authentication:** Clients pass JWT via SignalR `accessTokenFactory` (query string over HTTPS/WSS during WebSocket handshake, validated by ASP.NET Core JWT Bearer middleware). Unauthenticated connections are rejected.
- **Server-Authorized Groups:** Inside `OnConnectedAsync` (and scoped subscription hub methods validated server-side), the backend binds the connection ONLY to groups the authenticated principal is authorized to observe:
  - `org:{organizationId}` — Organization admins.
  - `branch:{branchId}` — Branch admins, receptionists, branch live displays.
  - `queue:{queueId}` — Counter staff, queue QR/live displays.
  - `counter:{counterId}` — Counter staff assigned to that counter.
  - `customer:{userId}` / `token:{tokenId}` — Customer tracking their own active tokens.
- **Strict Post-Commit Rule:** SignalR messages are published **only after** `DbContext` transaction commit succeeds.

### 3.2 Reconnection, REST Sync & Stale-Event Handling

WebSockets can drop on mobile networks or browser refreshes (`Details.md` Sec 7 & 8):

1. Every queue mutation increments a monotonic `Queues.Revision` (`bigint`). Every SignalR event carries `queueId` and `revision`.
2. When SignalR disconnects and reconnects (with automatic exponential backoff), the client **immediately calls REST** (`GET /api/tokens/{tokenId}` or `GET /api/queues/{queueId}`) to fetch the authoritative snapshot and its `snapshotRevision`.
3. Client state reducers **reject any SignalR event whose `revision <= lastAppliedRevision`** for that `queueId`, preventing out-of-order or pre-reconnect stale messages from overwriting fresher REST state.

### 3.3 Proposed SignalR Events Catalog (All 11 Events)

| Event Name | Target SignalR Groups | Trigger | Core Payload Fields |
|---|---|---|---|
| `TokenCreated` | `queue:{id}`, `branch:{id}`, `customer:{userId}` | `JoinQueue` / `CreateWalkInToken` | `queueId`, `revision`, `tokenId`, `displayNumber`, `waitingCount`, `sourceChannel` |
| `TokenCalled` | `queue:{id}`, `branch:{id}`, `counter:{id}`, `token:{id}` | `CallNext` / `CompleteAndNext` | `queueId`, `revision`, `tokenId`, `displayNumber`, `counterId`, `counterName`, `calledAt` |
| `ServiceStarted` | `queue:{id}`, `branch:{id}`, `counter:{id}`, `token:{id}` | `StartService` | `queueId`, `revision`, `tokenId`, `displayNumber`, `counterId`, `startedAt` |
| `TokenCompleted` | `queue:{id}`, `branch:{id}`, `counter:{id}`, `token:{id}` | `Complete` / `CompleteAndNext` | `queueId`, `revision`, `tokenId`, `displayNumber`, `completedAt` |
| `TokenSkipped` | `queue:{id}`, `branch:{id}`, `counter:{id}`, `token:{id}` | `SkipToken` | `queueId`, `revision`, `tokenId`, `displayNumber`, `skippedAt` |
| `TokenRecalled` | `queue:{id}`, `branch:{id}`, `counter:{id}`, `token:{id}` | `RecallToken` | `queueId`, `revision`, `tokenId`, `displayNumber`, `counterId`, `recalledAt` |
| `TokenCancelled` | `queue:{id}`, `branch:{id}`, `token:{id}` | `CancelToken` | `queueId`, `revision`, `tokenId`, `displayNumber`, `cancelledAt` |
| `QueueUpdated` | `queue:{id}`, `branch:{id}`, `org:{id}` | Any queue count/position shift | `queueId`, `revision`, `waitingCount`, `activeCounterCount`, `updatedAt` |
| `CounterStatusChanged` | `branch:{id}`, `queue:{id}`, `counter:{id}` | `OpenCounter` / `CloseCounter` | `counterId`, `counterName`, `status` (`Open`/`Closed`), `activeCounterCount` |
| `QueuePaused` | `queue:{id}`, `branch:{id}`, `org:{id}` | `PauseQueue` | `queueId`, `revision`, `reason`, `pausedAt` |
| `QueueResumed` | `queue:{id}`, `branch:{id}`, `org:{id}` | `ResumeQueue` | `queueId`, `revision`, `resumedAt` |

### 3.4 SignalR Communication & Reconnect Flow Diagram (`PROPOSED`)

```mermaid
sequenceDiagram
    autonumber
    participant Staff as "Staff Portal (Angular)"
    participant API as "ASP.NET Core API + SignalR Hub"
    participant DB as "PostgreSQL"
    participant Cust as "Customer (Android)"

    Cust->>API: "Connect WSS /hubs/queue (JWT)"
    API-->>Cust: "Joined authorized group token:{tokenId}"

    Staff->>API: "POST /api/counters/{c2}/call-next"
    API->>DB: "TX: D-025 Waiting -> Called; queue.revision = 147"
    DB-->>API: "Commit OK"
    API-->>Staff: "200 OK (revision 147)"

    Note over API,Cust: "Event published strictly AFTER DB commit"
    API-->>Cust: "SignalR: TokenCalled (D-025, Counter 02, revision 147)"
    API-->>Staff: "SignalR: QueueUpdated (revision 147)"

    Note over Cust: "Temporary mobile network drop; revision 148 missed"
    Cust->>API: "Reconnect WSS + Call GET /api/tokens/{tokenId}"
    API->>DB: "Read authoritative state (revision 149)"
    API-->>Cust: "200 OK Snapshot (revision 149)"
    API-->>Cust: "Delayed SignalR event (revision 148) -> Client discards (148 <= 149)"
```

---

## 4. Firebase Cloud Messaging (FCM) & Transactional Outbox (`PROPOSED`)

### 4.1 Notification Thresholds & Crossing Logic

- **Default Configurable Thresholds:** `10 waiting ahead`, `5 waiting ahead`, `2 waiting ahead`, plus `TokenCalled` (*"Proceed to Counter 02"*) and `QueuePaused` interruption alerts (`Details.md` Sec 7).
- **Crossing Detection (Not Equality):**
  - Suppose a customer joins when `6` tokens are ahead, or 2 tokens ahead cancel at once so waiting-ahead drops directly from `6` to `4` (never landing on `5`).
  - Evaluating `previousAhead > threshold && currentAhead <= threshold` catches the crossing accurately both on **token creation** and on **queue progression/cancellation**.
- **Urgency Prioritization:** If a single queue change causes a token to cross multiple thresholds simultaneously (e.g., jumping from `6` ahead to `1` ahead, crossing both `5` and `2`), send **only the most urgent threshold alert** (`2 waiting ahead`) and mark superseded thresholds (`5`, `10`) as `Suppressed` in `NotificationLogs` so the customer is not spammed.
- **Deduplication:** Enforced via unique constraint `NotificationLogs(token_id, deduplication_key)` (e.g., `THRESHOLD:2`, `CALLED:counter_call_seq`), preventing duplicate pushes if an outbox message is retried.

### 4.2 Transactional Outbox Pattern & Worker Processing

1. **In-Transaction Outbox Write:** Every `JoinQueue`, `CallNext`, `Cancel`, `Skip`, or `Pause` database transaction inserts an `OutboxMessages` row (`status = 'Pending'`) **before committing**. If the transaction rolls back, no outbox message exists; if the server crashes right after commit, the outbox message survives in PostgreSQL.
2. **Background Worker Polling (`.NET BackgroundService`):**
   - Polls `OutboxMessages` where `status = 'Pending'` and `next_attempt_at <= NOW()` using `FOR UPDATE SKIP LOCKED` so concurrent worker instances never process the same message simultaneously.
   - Evaluates affected waiting tokens, builds deduplicated `NotificationLogs`, queries active `DeviceRegistrations` for target users, and calls FCM.
3. **Retries & Failure Handling:**
   - **Transient FCM Errors** (network timeout, `UNAVAILABLE`, `INTERNAL`, `5xx`): Increment `retry_count`, compute exponential backoff (`next_attempt_at`), log error, and keep retryable until `MaxRetries` (e.g., 5 attempts), after which status transitions to `DeadLettered`/`Failed` for operator inspection.
   - **Invalid Device Registrations** (`UNREGISTERED` / `INVALID_ARGUMENT` from FCM): Immediately mark `DeviceRegistrations.is_active = false` and `invalidated_at = NOW()` so dead tokens are never retried.
4. **Delivery Caveats (`Details.md` Sec 7):** Push delivery over mobile networks and OEM battery savers is **best-effort, not guaranteed**. SmartQueue logs attempts and provider responses without claiming a message was "read", surfaces Android notification permission status clearly in-app, and refreshes token status via REST whenever the app opens.

### 4.3 Outbox & Notification Workflow Diagram (`PROPOSED`)

```mermaid
sequenceDiagram
    autonumber
    participant API as "Queue Engine (API)"
    participant PG as "PostgreSQL (Tokens + Outbox + Logs)"
    participant Worker as "BackgroundService (Outbox Worker)"
    participant FCM as "Firebase Cloud Messaging"
    participant Phone as "Customer Android (Background)"

    API->>PG: "BEGIN TX: Update Token/Queue + INSERT OutboxMessages (Pending)"
    PG-->>API: "COMMIT OK"

    loop "Periodic Poll / Wakeup"
        Worker->>PG: "Claim Pending OutboxMessages (FOR UPDATE SKIP LOCKED)"
        Worker->>PG: "Evaluate waiting-ahead crossings & check NotificationLogs dedup key"
        Worker->>PG: "Fetch active DeviceRegistrations"
        Worker->>FCM: "Send highest-priority alert (e.g., 2 waiting ahead)"

        alt "FCM 200 Success"
            FCM-->>Worker: "Provider Message ID"
            FCM-->>Phone: "Push Notification Delivered"
            Worker->>PG: "Mark NotificationLog Sent & OutboxMessage Processed"
        else "Transient FCM Error (503 / Timeout)"
            FCM-->>Worker: "Transient Failure"
            Worker->>PG: "Increment retry_count; schedule next_attempt_at (backoff)"
        else "Invalid / Unregistered Token"
            FCM-->>Worker: "UNREGISTERED"
            Worker->>PG: "Set DeviceRegistration.is_active = false; mark log Failed"
        end
    end
```

---

## Related Documentation

- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — State transitions, QR expiry, and waiting-ahead logic
- [03 — System Architecture](./03-system-architecture.md) — Clean Architecture use cases and BackgroundService host
- [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md) — `OutboxMessages`, `NotificationLogs`, `DeviceRegistrations` schemas
- [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md) — API auth/rate limiting and integration test cases (`TC-10`, `TC-11`, `TC-12`)
