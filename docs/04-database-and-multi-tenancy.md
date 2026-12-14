# 04 — Database Architecture & Multi-Tenancy

> **Document Purpose:** Provide the complete PostgreSQL database design reference, 22-entity conceptual schema, Entity Relationship Diagram (ERD), multi-tenancy isolation architecture, transactional concurrency patterns, and backup/recovery strategy.  
> **Primary Source:** [Details.md](./Details.md) Sections 5, 10, 11, and 13.  
> **Status Notice (`PROPOSED` / Pending Approval):** The database schema, entity definitions, and multi-tenancy design in this document are **PROPOSED** and **not yet finalized or implemented**. Currently, `SmartQueueDbContext.cs` (`IMPLEMENTED`) contains zero `DbSet` properties, zero migrations, and still targets SQL Server (`UseSqlServer`) alongside an early 8-entity draft in `SmartQueue.Domain/Entities/`. Finalize open decisions (`OD-01`, `OD-04`) and migrate to Npgsql before generating EF Core migrations.

---

## 1. Multi-Tenancy Architecture

SmartQueue serves multiple independent organizations while giving customers **one universal account** across the platform (`PROPOSED`).

### 1.1 Global Identity vs Tenant-Scoped Operational Data

| Data Classification | Conceptual Entities | Isolation Rule |
|---|---|---|
| **Global Platform Identity** | `Users`, `CustomerProfiles`, `DeviceRegistrations`, platform `Roles` / `Permissions` | **Not locked to a single organization.** A customer registers once and can hold tokens across *ABC Bank*, *City Clinic*, and *Diagnostic Lab*. Customers may only read/modify their own profile, devices, and tokens. |
| **Tenant-Scoped Operational Data** | `Branches`, `Departments`, `Services`, `Queues`, `Counters`, `StaffMemberships`, `CounterAssignments`, `CounterSessions`, `QueueDailySequences`, `QrCredentials`, `QueueJoinSessions`, `Tokens`, `TokenStatusHistory`, `NotificationLogs`, `OutboxMessages`, `AuditLogs` | **Strictly scoped to `OrganizationId`.** Organization A staff/admins must never read, mutate, or infer Organization B records. |

> **Special Cross-Cutting Case (`Tokens`):** A `Token` belongs operationally to one `OrganizationId` (tenant-scoped for staff, queue metrics, and displays) AND optionally links to a global `CustomerUserId` (`null` for walk-in tokens) so the authenticated customer can view their own active tokens and cross-organization history (`Details.md` Sec 8 & 10).

### 1.2 Strategy Comparison: Shared Database vs Database per Organization (`OPEN`)

Per `Details.md` Section 10, **Option A (Shared Database)** is the `PROPOSED` MVP recommendation, while the final choice remains `OPEN` (`OD-01`):

| Dimension | Option A — Shared Database (`PROPOSED` MVP Default) | Option B — Database per Organization (`OPEN` Alternative) |
|---|---|---|
| **Topology** | Single PostgreSQL database (`smartqueue`) storing global tables and `OrganizationId`-partitioned tenant tables. | Master registry DB (`smartqueue_master`) for global identity/routing + dedicated DB per org (`org_001`, `org_002`, ...). |
| **Provisioning & Migrations** | Simpler: onboarding a new org is a row insert; EF Core migrations run once per deployment. | High operational complexity: automated DB provisioning and fan-out migrations across N databases. |
| **Isolation Mechanism** | Logical isolation via server-side tenant context, EF Core global query filters, composite FKs, and optional PostgreSQL RLS. | Physical database separation per organization. |
| **Global Customer History** | Direct indexed queries across `Tokens` by `CustomerUserId`. | Requires cross-database fan-out queries or materialized read replicas in `smartqueue_master`. |
| **Backup & Tenant Restore** | Shared backups/PITR; restoring a single tenant without affecting others requires selective export/staging restore. | Straightforward per-organization backup and point-in-time restore. |
| **MVP Cost & Complexity** | **Lower** — optimal for pilot validation and affordable Nepali SME SaaS pricing. | **Higher** — suited later for large enterprise/regulated banking tiers if demanded. |

### 1.3 Multi-Tenant Architecture Diagram (`PROPOSED` vs `OPEN`)

```mermaid
flowchart TB
    subgraph OptionA["Option A: Shared Database (PROPOSED MVP Default)"]
        API_A["ASP.NET Core Backend (Trusted Server Tenant Context)"]
        PG_A[("PostgreSQL: smartqueue")]
        GLOBAL_A["Global Identity Tables: Users, CustomerProfiles, Devices"]
        TEN_A1["Tenant A Scoped Rows (organization_id = A)"]
        TEN_A2["Tenant B Scoped Rows (organization_id = B)"]
        API_A -- "EF Core Global Filters + RLS SET LOCAL" --> PG_A
        PG_A --> GLOBAL_A
        PG_A --> TEN_A1
        PG_A --> TEN_A2
    end

    subgraph OptionB["Option B: Database per Organization (OPEN Enterprise Alternative)"]
        API_B["ASP.NET Core Backend (Server-Side Tenant Router)"]
        MASTER[("smartqueue_master: Org Registry & Global Identity")]
        DB1[("org_001 Operational DB")]
        DB2[("org_002 Operational DB")]
        API_B --> MASTER
        API_B --> DB1
        API_B --> DB2
    end
```

### 1.4 Defense-in-Depth Tenant Isolation (`PROPOSED` under Option A)

Relying on a single check is fragile. SmartQueue proposes **four concentric layers**:

1. **Server-Side Tenant Context Resolution (`ITenantContext`):**
   - For **staff/admin/display** requests: `OrganizationId` is derived strictly from verified JWT claims and active `StaffMemberships` / `DisplayClient` credentials—**never** from an unvalidated client header, query param, or request body field.
   - For **customer QR joining**: `OrganizationId` is resolved server-side from the validated `QrCredential` / `Queue` record.
   - Database routing metadata and connection credentials are never exposed to clients (`Details.md` Sec 10).
2. **EF Core Global Query Filters:**
   - Every tenant-scoped entity implements `ITenantEntity` (`Guid OrganizationId`).
   - `SmartQueueDbContext.OnModelCreating` applies `.HasQueryFilter(e => _tenantContext.IsSystemOrGlobal || e.OrganizationId == _tenantContext.OrganizationId)`.
   - Global customer queries (e.g., `GET /api/tokens/my-active`, `GET /api/tokens/history`) use dedicated read methods that explicitly scope by `CustomerUserId == currentUserId` when bypassing the single-tenant filter via `.IgnoreQueryFilters()`, enforced by code review and automated isolation tests.
3. **PostgreSQL Row-Level Security (RLS — Defense in Depth):**
   - Before executing tenant-scoped queries inside a DB connection/transaction, an EF Core `DbConnectionInterceptor` / transaction helper executes:
     ```sql
     SELECT set_config('app.current_tenant_id', @orgId::text, true);
     ```
   - RLS policies on tenant tables enforce `organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`, blocking accidental cross-tenant leaks even if a raw SQL query omits a `WHERE` clause. (Background workers and cross-org customer queries use explicit controlled roles/bypass settings audited in infrastructure.)
4. **Tenant-Consistent Foreign Keys:**
   - Composite unique constraints `(organization_id, id)` on parent entities allow child entities to use composite foreign keys `FOREIGN KEY (organization_id, queue_id) REFERENCES queues (organization_id, id)` (`PROPOSED`), making cross-tenant references impossible at the database engine level.

---

## 2. Conceptual Data Model (22 Entities — `PROPOSED`)

All 22 conceptual entities from `Details.md` Section 11 are specified below. Unless noted, primary keys are `UUID` (`uuid` in PostgreSQL) and all timestamps are stored in **UTC** (`timestamptz`).

### 2.1 Organization Hierarchy Group

#### 1. `Organizations`
- **Purpose:** Top-level tenant registry representing a participating institution.
- **Key Attributes:** `id`, `name`, `slug`, `contact_email`, `contact_phone`, `time_zone_id` (default `'Asia/Kathmandu'` — `OPEN` vs Branch placement), `is_active`, `created_at`, `updated_at`.
- **PK / FKs:** PK `id`; no FKs.
- **Relationships:** 1:N to `Branches`, `StaffMemberships`, `Roles`, and tenant-owned operational tables.
- **Tenant Ownership:** Root Tenant Entity.
- **Uniqueness & Indexing:** Unique `slug` (partial/active unique `name` optional); index on `is_active`.
- **Scaffold Status:** `IMPLEMENTED` in `Organization.cs` (missing `Slug`, `TimeZoneId`, `UpdatedAt`).

#### 2. `Branches`
- **Purpose:** Physical location of an organization where customers scan QR codes and receive service.
- **Key Attributes:** `id`, `organization_id`, `name`, `code`, `address`, `time_zone_id` (`OPEN` overlap with Organization), `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FK `organization_id -> Organizations(id)`.
- **Relationships:** Belongs to `Organizations`; 1:N to `Departments` (`OPEN`), `Services`, `Queues`, `Counters`, `StaffMemberships`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, id)` (for composite FKs); unique `(organization_id, name)` or `(organization_id, code)`.
- **Scaffold Status:** `IMPLEMENTED` in `Branch.cs`.

#### 3. `Departments`
- **Purpose:** Logical grouping of services (e.g., *Teller Operations*, *Outpatient OPD*).
- **Key Attributes:** `id`, `organization_id`, `branch_id` (nullable if org-wide — `OPEN`), `name`, `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FK `organization_id -> Organizations(id)`, optional FK `(organization_id, branch_id) -> Branches(organization_id, id)`.
- **Relationships:** `OPEN` (`OD-04`): Either belongs to `Branch` or `Organization`, and groups 0..N `Services`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, branch_id, name)` (null-safe unique index if branch optional).
- **Scaffold Status:** Missing in current codebase (`PROPOSED`).

#### 4. `Services`
- **Purpose:** Customer-facing service catalog item (e.g., *Cash Deposit*, *Sample Collection*). Defines display `token_prefix`.
- **Key Attributes:** `id`, `organization_id`, `branch_id`, `department_id` (nullable — `OPEN`), `name`, `token_prefix` (e.g., `'D'`), `estimated_avg_service_seconds` (nullable), `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FKs `(organization_id, branch_id) -> Branches`, optional `(organization_id, department_id) -> Departments`.
- **Relationships:** Belongs to `Branches` (and optionally `Departments`); 1:N (or 1:1 — `OPEN`) to `Queues`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, id)`; unique `(branch_id, token_prefix)` to prevent ambiguous token prefixes within the same branch.
- **Scaffold Status:** `IMPLEMENTED` in `Service.cs` (lacks `OrganizationId`, `DepartmentId`, and link to separate `Queue`).

#### 5. `Queues`
- **Purpose:** Operational queue stream for a service at a branch; manages live state (`is_paused`, `is_accepting_joins`), revision counter, and notification/grace policies.
- **Key Attributes:** `id`, `organization_id`, `branch_id`, `service_id`, `name`, `is_paused`, `is_accepting_joins`, `is_active`, `revision` (`bigint` monotonic counter for SignalR stale-event detection), `grace_period_seconds` (nullable/config), `notification_thresholds_json` (e.g., `[10, 5, 2]`), `created_at`.
- **PK / FKs:** PK `id`; FKs `(organization_id, branch_id) -> Branches`, `(organization_id, service_id) -> Services`.
- **Relationships:** Belongs to `Services` & `Branches`; 1:N to `QueueDailySequences`, `QrCredentials`, `QueueJoinSessions`, `Tokens`; M:N with `Counters` via `CounterAssignments`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, id)`; index `(branch_id, is_active)`.
- **Scaffold Status:** Missing in current codebase (`PROPOSED`).

#### 6. `Counters`
- **Purpose:** Physical desk or service window in a branch (e.g., *Counter 01*).
- **Key Attributes:** `id`, `organization_id`, `branch_id`, `name`, `code`, `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FK `(organization_id, branch_id) -> Branches`.
- **Relationships:** Belongs to `Branches`; 1:N to `CounterAssignments`, `CounterSessions`, and currently assigned `Tokens`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, id)`; unique `(branch_id, code)`.
- **Scaffold Status:** Missing in current codebase (`PROPOSED`).

---

### 2.2 Identity, Customer Profile & Scoped RBAC Group

#### 7. `Users`
- **Purpose:** Global authentication account for ASP.NET Core Identity (customers, staff, admins, and display service accounts or separate display credential linkage).
- **Key Attributes:** `id`, `email`, `phone_number`, `password_hash`, `phone_confirmed`, `email_confirmed`, `user_type` / account flags, `is_active`, `created_at`.
- **PK / FKs:** PK `id`; integrates with ASP.NET Core Identity tables (`AspNetUsers` or mapped schema).
- **Relationships:** 1:0..1 `CustomerProfiles`; 1:N `StaffMemberships`, `DeviceRegistrations`, `Tokens` (as customer).
- **Tenant Ownership:** **Global**.
- **Uniqueness & Indexing:** Unique normalized `email` (where not null); unique normalized `phone_number` (where not null).
- **Scaffold Status:** `IMPLEMENTED` in `User.cs` (plain POCO; not yet wired to ASP.NET Core Identity).

#### 8. `CustomerProfiles`
- **Purpose:** Minimal customer display/preference profile separated from staff credentials (`Details.md` Sec 11 & 13). Avoids sensitive bank/medical fields.
- **Key Attributes:** `user_id` (PK & FK), `full_name`, `preferred_language` (optional), `notifications_enabled`, `updated_at`.
- **PK / FKs:** PK `user_id`; FK `user_id -> Users(id)`.
- **Relationships:** 1:1 with `Users`.
- **Tenant Ownership:** **Global**.
- **Uniqueness & Indexing:** PK `user_id`.
- **Scaffold Status:** Missing (`User.cs` currently embeds `FullName`).

#### 9. `Roles`
- **Purpose:** Named RBAC roles (`PlatformAdmin`, `OrgAdmin`, `BranchAdmin`, `Receptionist`, `CounterStaff`, `Customer`, `DisplayClient`).
- **Key Attributes:** `id`, `organization_id` (nullable for system-defined global roles), `name`, `description`, `is_system_role`.
- **PK / FKs:** PK `id`; optional FK `organization_id -> Organizations(id)`.
- **Relationships:** M:N with `Permissions` (via join table); 1:N to `StaffMemberships`.
- **Tenant Ownership:** Global (system roles) or Tenant-scoped (if custom org roles supported later).
- **Uniqueness & Indexing:** Unique `(COALESCE(organization_id, zero_uuid), name)`.
- **Scaffold Status:** Missing (`OrganizationMember.Role` is currently an unconstrained string).

#### 10. `Permissions`
- **Purpose:** Fine-grained capability definitions (e.g., `queue:call-next`, `queue:pause`, `token:walk-in`, `qr:display`, `org:manage`).
- **Key Attributes:** `id`, `code`, `description`, `scope_level` (`Platform`, `Organization`, `Branch`, `Counter`).
- **PK / FKs:** PK `id` (mapped to `Roles` via `RolePermissions` join relation).
- **Relationships:** M:N with `Roles`.
- **Tenant Ownership:** **Global** reference catalog.
- **Uniqueness & Indexing:** Unique `code`.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 11. `StaffMemberships`
- **Purpose:** Binds a `User` to an `Organization` (and optionally a `Branch`) with a scoped `Role`. Replaces the early `OrganizationMember` entity.
- **Key Attributes:** `id`, `organization_id`, `user_id`, `branch_id` (nullable for `OrgAdmin`, required for `BranchAdmin`/`CounterStaff`/`Receptionist`), `role_id`, `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FKs `organization_id -> Organizations`, `user_id -> Users`, `(organization_id, branch_id) -> Branches`, `role_id -> Roles`.
- **Relationships:** Links `Users` <-> `Organizations` <-> `Roles` <-> optional `Branches`; 1:N to `CounterSessions`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(organization_id, user_id, branch_id, role_id)` (active membership); index `(user_id, is_active)`.
- **Scaffold Status:** Partial early equivalent `OrganizationMember.cs` (`IMPLEMENTED`, lacks `BranchId` and `RoleId` FK).

---

### 2.3 Counter Operations & Sequencing Group

#### 12. `CounterAssignments`
- **Purpose:** Configures which `Queues` a given `Counter` is authorized to serve (enables many-to-many or 1-to-many queue-to-counter routing).
- **Key Attributes:** `id`, `organization_id`, `counter_id`, `queue_id`, `is_active`, `created_at`.
- **PK / FKs:** PK `id`; FKs `(organization_id, counter_id) -> Counters`, `(organization_id, queue_id) -> Queues`.
- **Relationships:** Links `Counters` and `Queues`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `(counter_id, queue_id)`; index `(queue_id, is_active)`.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 13. `CounterSessions`
- **Purpose:** Tracks when a physical `Counter` is opened/closed by a specific `StaffMembership` for auditing and active capacity calculations.
- **Key Attributes:** `id`, `organization_id`, `counter_id`, `staff_membership_id`, `opened_at`, `closed_at` (nullable), `status` (`Open`, `Closed`).
- **PK / FKs:** PK `id`; FKs `(organization_id, counter_id) -> Counters`, `(organization_id, staff_membership_id) -> StaffMemberships`.
- **Relationships:** Belongs to `Counters` and `StaffMemberships`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** **Partial unique index** `(counter_id) WHERE closed_at IS NULL` — guarantees a counter has at most one active open session at a time.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 14. `QueueDailySequences`
- **Purpose:** Atomic sequence counter per `(Queue, BusinessDate)` ensuring unique, gap-controlled sequential token allocation starting at `001` each business day.
- **Key Attributes:** `id`, `organization_id`, `queue_id`, `business_date` (`date`), `last_number` (`int`, starts at `0`, incremented atomically to `1` on first token), `updated_at`.
- **PK / FKs:** PK `id`; FK `(organization_id, queue_id) -> Queues`.
- **Relationships:** Belongs to `Queues`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** **Critical Unique Constraint:** `(queue_id, business_date)`.
- **Scaffold Status:** Early equivalent `DailyQueueCounter.cs` (`IMPLEMENTED`, links to `ServiceId` without `OrganizationId` or `QueueId`).

---

### 2.4 QR & Joining Group

#### 15. `QrCredentials`
- **Purpose:** Short-lived dynamic QR code records generated for authorized branch/service/queue displays (30-second rotation default).
- **Key Attributes:** `id`, `organization_id`, `queue_id`, `token_hash` / `code` (opaque random token or signed token identifier), `issued_at`, `expires_at`, `revoked_at` (nullable).
- **PK / FKs:** PK `id`; FK `(organization_id, queue_id) -> Queues`.
- **Relationships:** Belongs to `Queues`; 1:N to `QueueJoinSessions`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Unique `code` / `token_hash`; index `(queue_id, expires_at)`.
- **Scaffold Status:** Early equivalent `QueueQrCode.cs` (`IMPLEMENTED`, lacks `ExpiresAt`, `OrganizationId`, and `QueueId`).

#### 16. `QueueJoinSessions`
- **Purpose:** Customer-bound, single-use, 60-second joining session created when a customer scans a valid `QrCredential` and consumed atomically when confirming a token (`Details.md` Sec 4 & 11).
- **Key Attributes:** `id`, `organization_id`, `queue_id`, `qr_credential_id`, `customer_user_id`, `created_at`, `expires_at`, `consumed_at` (nullable), `resulting_token_id` (nullable).
- **PK / FKs:** PK `id`; FKs `(organization_id, queue_id) -> Queues`, `(organization_id, qr_credential_id) -> QrCredentials`, `customer_user_id -> Users(id)`.
- **Relationships:** Links `QrCredentials`, `Queues`, `Users`, and optionally resulting `Tokens`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Index `(customer_user_id, queue_id, expires_at)`; index `(id) WHERE consumed_at IS NULL`.
- **Scaffold Status:** Missing (`PROPOSED`).

---

### 2.5 Token & Queue State Group

#### 17. `Tokens`
- **Purpose:** Authoritative record for every digital and walk-in queue token, its status, assigned counter, business date, and idempotency key.
- **Key Attributes:** `id` (globally unique UUID), `organization_id`, `branch_id`, `queue_id`, `customer_user_id` (`uuid NULL` — nullable for walk-ins!), `counter_id` (`uuid NULL` — set when `Called`/`InService`), `business_date` (`date` in `Asia/Kathmandu`), `sequence_number` (`int`), `display_number` (e.g., `'D-025'`), `source_channel` (`QR`, `WalkIn`), `status` (`Waiting`, `Called`, `InService`, `Completed`, `Skipped`, `Cancelled`, `Expired`), `idempotency_key` (`varchar NULL`), `issued_at`, `called_at`, `service_started_at`, `completed_at`, `skipped_at`, `cancelled_at`, `expired_at`.
- **PK / FKs:** PK `id`; FKs `(organization_id, branch_id) -> Branches`, `(organization_id, queue_id) -> Queues`, optional `customer_user_id -> Users`, optional `(organization_id, counter_id) -> Counters`.
- **Relationships:** Belongs to `Queues`, optional `Users`, optional `Counters`; 1:N to `TokenStatusHistory` and `NotificationLogs`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`), with customer read visibility where `customer_user_id = current_user`.
- **Critical Uniqueness & Indexing (`PROPOSED`):**
  1. `UNIQUE (queue_id, business_date, sequence_number)` — **prevents duplicate token numbers**.
  2. `UNIQUE (queue_id, business_date, customer_user_id) WHERE customer_user_id IS NOT NULL AND status IN ('Waiting', 'Called', 'InService')` — **enforces one active token per customer per queue**.
  3. `UNIQUE (counter_id) WHERE counter_id IS NOT NULL AND status IN ('Called', 'InService')` — **enforces at most one active token per counter**.
  4. `UNIQUE (organization_id, customer_user_id, idempotency_key) WHERE idempotency_key IS NOT NULL` — **enforces idempotent retries**.
  5. Index `(queue_id, business_date, status, sequence_number)` for fast FIFO `Call Next` and waiting-ahead count queries.
  6. Index `(customer_user_id, issued_at DESC)` for customer active tokens and history.
- **Scaffold Status:** Early equivalent `QueueToken.cs` (`IMPLEMENTED`, but `UserId` is non-nullable, links to `ServiceId` not `QueueId`, lacks `OrganizationId`, `CounterId`, `IdempotencyKey`, and uses `Serving` instead of `InService`).

#### 18. `TokenStatusHistory`
- **Purpose:** Immutable transition log recording every lifecycle change for a token (including auditable `Recall` actions).
- **Key Attributes:** `id`, `organization_id`, `token_id`, `from_status` (nullable for initial creation), `to_status`, `action_name` (`Issued`, `Called`, `ServiceStarted`, `Completed`, `Skipped`, `Recalled`, `Cancelled`, `Expired`), `counter_id` (nullable), `actor_user_id` (nullable for system expiration), `reason` (nullable), `occurred_at`.
- **PK / FKs:** PK `id`; FKs `(organization_id, token_id) -> Tokens`, optional `actor_user_id -> Users`.
- **Relationships:** Belongs to `Tokens`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`).
- **Uniqueness & Indexing:** Index `(token_id, occurred_at ASC)`.
- **Scaffold Status:** Missing (`PROPOSED`).

---

### 2.6 Notifications, Outbox & Audit Group

#### 19. `DeviceRegistrations`
- **Purpose:** Stores customer Android FCM device tokens for background push alerts and invalidation tracking.
- **Key Attributes:** `id`, `user_id`, `platform` (`Android`), `fcm_token`, `device_identifier`, `is_active`, `last_seen_at`, `invalidated_at` (nullable), `created_at`.
- **PK / FKs:** PK `id`; FK `user_id -> Users(id)`.
- **Relationships:** Belongs to `Users`; 1:N to `NotificationLogs`.
- **Tenant Ownership:** **Global** (tied to global customer user).
- **Uniqueness & Indexing:** Unique `fcm_token`; index `(user_id, is_active)`.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 20. `NotificationLogs`
- **Purpose:** Records every FCM notification decision, deduplication key, delivery attempt, transient error, or permanent failure (`Details.md` Sec 7 & 11). Never claims a push notification was "read".
- **Key Attributes:** `id`, `organization_id`, `token_id`, `user_id`, `device_registration_id` (nullable), `notification_type` (`ThresholdAlert`, `TokenCalled`, `QueuePaused`), `threshold_value` (nullable, e.g., `10`, `5`, `2`), `deduplication_key`, `status` (`Pending`, `Sent`, `Retrying`, `Failed`, `Suppressed`), `attempt_count`, `provider_message_id` (nullable), `error_code` (nullable), `created_at`, `sent_at` (nullable).
- **PK / FKs:** PK `id`; FKs `(organization_id, token_id) -> Tokens`, `user_id -> Users`, optional `device_registration_id -> DeviceRegistrations`.
- **Relationships:** Belongs to `Tokens`, `Users`, and optional `DeviceRegistrations`.
- **Tenant Ownership:** Tenant-scoped (`organization_id`), readable by `user_id` via `GET /api/notifications`.
- **Uniqueness & Indexing:** **Critical Unique Constraint:** `(token_id, deduplication_key)` — prevents duplicate alerts for the same `(token, threshold)`. Index `(user_id, created_at DESC)`.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 21. `OutboxMessages`
- **Purpose:** Durable transactional outbox persisted atomically inside queue/token transactions so background workers reliably dispatch FCM notifications even across crashes (`Details.md` Sec 5, 7, 11).
- **Key Attributes:** `id`, `organization_id`, `event_type`, `aggregate_id` (e.g., `queue_id` or `token_id`), `payload_json` (`jsonb`), `status` (`Pending`, `Processing`, `Processed`, `DeadLettered`), `retry_count`, `next_attempt_at`, `locked_until` (nullable), `last_error` (nullable), `created_at`, `processed_at` (nullable).
- **PK / FKs:** PK `id`; FK `organization_id -> Organizations(id)`.
- **Relationships:** Tenant-scoped durable queue table.
- **Tenant Ownership:** Tenant-scoped (`organization_id`); polled by infrastructure `BackgroundService`.
- **Uniqueness & Indexing:** Partial index `(status, next_attempt_at) WHERE status IN ('Pending', 'Processing')` for fast outbox polling.
- **Scaffold Status:** Missing (`PROPOSED`).

#### 22. `AuditLogs`
- **Purpose:** Immutable operational and security audit trail (admin changes, staff queue overrides, cross-tenant authorization denials, counter open/close).
- **Key Attributes:** `id`, `organization_id` (nullable for platform-level events), `actor_user_id` (nullable), `actor_role`, `action`, `entity_type`, `entity_id`, `metadata_json` (`jsonb`), `ip_address` (optional/redacted as needed), `correlation_id`, `occurred_at`.
- **PK / FKs:** PK `id`; optional FKs `organization_id -> Organizations`, `actor_user_id -> Users`.
- **Relationships:** Append-only operational audit record.
- **Tenant Ownership:** Tenant-scoped (`organization_id`) or Platform-level (`NULL`).
- **Uniqueness & Indexing:** Index `(organization_id, occurred_at DESC)`; index `(entity_type, entity_id)`.
- **Scaffold Status:** Missing (`PROPOSED`).

---

## 3. Proposed Entity Relationship Diagram (`PROPOSED`)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ BRANCHES : "has"
    ORGANIZATIONS ||--o{ STAFF_MEMBERSHIPS : "employs"
    ORGANIZATIONS ||--o{ ROLES : "scopes"
    ORGANIZATIONS ||--o{ OUTBOX_MESSAGES : "emits"
    ORGANIZATIONS ||--o{ AUDIT_LOGS : "records"

    BRANCHES ||--o{ DEPARTMENTS : "contains (OPEN)"
    BRANCHES ||--o{ SERVICES : "offers"
    BRANCHES ||--o{ QUEUES : "operates"
    BRANCHES ||--o{ COUNTERS : "houses"
    BRANCHES ||--o{ STAFF_MEMBERSHIPS : "scopes"

    DEPARTMENTS o|--o{ SERVICES : "groups (OPEN)"
    SERVICES ||--o{ QUEUES : "backed by"

    USERS ||--o| CUSTOMER_PROFILES : "has"
    USERS ||--o{ STAFF_MEMBERSHIPS : "holds"
    USERS ||--o{ DEVICE_REGISTRATIONS : "registers"
    USERS ||--o{ QUEUE_JOIN_SESSIONS : "initiates"
    USERS ||--o{ TOKENS : "owns (nullable for walk-in)"

    ROLES ||--o{ STAFF_MEMBERSHIPS : "assigned via"
    ROLES }o--o{ PERMISSIONS : "grants"

    COUNTERS ||--o{ COUNTER_ASSIGNMENTS : "serves"
    QUEUES ||--o{ COUNTER_ASSIGNMENTS : "served by"
    COUNTERS ||--o{ COUNTER_SESSIONS : "opens"
    STAFF_MEMBERSHIPS ||--o{ COUNTER_SESSIONS : "operates"

    QUEUES ||--o{ QUEUE_DAILY_SEQUENCES : "tracks daily"
    QUEUES ||--o{ QR_CREDENTIALS : "rotates"
    QUEUES ||--o{ QUEUE_JOIN_SESSIONS : "targeted by"
    QUEUES ||--o{ TOKENS : "contains"

    QR_CREDENTIALS ||--o{ QUEUE_JOIN_SESSIONS : "issues"
    QUEUE_JOIN_SESSIONS ||--o| TOKENS : "consumes into"
    COUNTERS ||--o{ TOKENS : "serves active"

    TOKENS ||--o{ TOKEN_STATUS_HISTORY : "logs transitions"
    TOKENS ||--o{ NOTIFICATION_LOGS : "triggers"
    DEVICE_REGISTRATIONS ||--o{ NOTIFICATION_LOGS : "receives"

    ORGANIZATIONS {
        uuid id PK
        varchar name
        varchar time_zone_id
        boolean is_active
    }
    BRANCHES {
        uuid id PK
        uuid organization_id FK
        varchar name
        varchar time_zone_id
        boolean is_active
    }
    DEPARTMENTS {
        uuid id PK
        uuid organization_id FK
        uuid branch_id FK
        varchar name
    }
    SERVICES {
        uuid id PK
        uuid organization_id FK
        uuid branch_id FK
        uuid department_id FK
        varchar name
        varchar token_prefix
    }
    QUEUES {
        uuid id PK
        uuid organization_id FK
        uuid branch_id FK
        uuid service_id FK
        boolean is_paused
        bigint revision
    }
    COUNTERS {
        uuid id PK
        uuid organization_id FK
        uuid branch_id FK
        varchar code
        boolean is_active
    }
    USERS {
        uuid id PK
        varchar email
        varchar phone_number
        boolean is_active
    }
    CUSTOMER_PROFILES {
        uuid user_id PK
        varchar full_name
        boolean notifications_enabled
    }
    STAFF_MEMBERSHIPS {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        uuid branch_id FK
        uuid role_id FK
    }
    ROLES {
        uuid id PK
        uuid organization_id FK
        varchar name
    }
    PERMISSIONS {
        uuid id PK
        varchar code
        varchar scope_level
    }
    COUNTER_ASSIGNMENTS {
        uuid id PK
        uuid organization_id FK
        uuid counter_id FK
        uuid queue_id FK
    }
    COUNTER_SESSIONS {
        uuid id PK
        uuid organization_id FK
        uuid counter_id FK
        uuid staff_membership_id FK
        timestamptz closed_at
    }
    QUEUE_DAILY_SEQUENCES {
        uuid id PK
        uuid organization_id FK
        uuid queue_id FK
        date business_date
        int last_number
    }
    QR_CREDENTIALS {
        uuid id PK
        uuid organization_id FK
        uuid queue_id FK
        varchar token_hash
        timestamptz expires_at
    }
    QUEUE_JOIN_SESSIONS {
        uuid id PK
        uuid organization_id FK
        uuid queue_id FK
        uuid qr_credential_id FK
        uuid customer_user_id FK
        timestamptz consumed_at
    }
    TOKENS {
        uuid id PK
        uuid organization_id FK
        uuid queue_id FK
        uuid customer_user_id FK
        uuid counter_id FK
        date business_date
        int sequence_number
        varchar display_number
        varchar status
        varchar idempotency_key
    }
    TOKEN_STATUS_HISTORY {
        uuid id PK
        uuid organization_id FK
        uuid token_id FK
        varchar from_status
        varchar to_status
        timestamptz occurred_at
    }
    DEVICE_REGISTRATIONS {
        uuid id PK
        uuid user_id FK
        varchar fcm_token
        boolean is_active
    }
    NOTIFICATION_LOGS {
        uuid id PK
        uuid organization_id FK
        uuid token_id FK
        varchar deduplication_key
        varchar status
    }
    OUTBOX_MESSAGES {
        uuid id PK
        uuid organization_id FK
        varchar event_type
        jsonb payload_json
        varchar status
    }
    AUDIT_LOGS {
        uuid id PK
        uuid organization_id FK
        uuid actor_user_id FK
        varchar action
        timestamptz occurred_at
    }
```

---

## 4. Database Transactions & PostgreSQL Concurrency Examples (`PROPOSED`)

### 4.1 Atomic Token Allocation & Single-Use Session Consumption

Inside a single `READ COMMITTED` PostgreSQL transaction (safe because `INSERT ... ON CONFLICT DO UPDATE` acquires a row-level lock on the `(queue_id, business_date)` row):

```sql
BEGIN;

-- 1. Consume the customer's QueueJoinSession at most once
UPDATE queue_join_sessions
SET consumed_at = NOW()
WHERE id = @join_session_id
  AND customer_user_id = @customer_user_id
  AND queue_id = @queue_id
  AND consumed_at IS NULL
  AND expires_at > NOW()
RETURNING id;
-- If 0 rows returned: check if already consumed for this idempotency_key (return existing token) or fail with 409/410.

-- 2. Atomically increment the daily sequence (starts at 1 for new business_date)
INSERT INTO queue_daily_sequences (id, organization_id, queue_id, business_date, last_number, updated_at)
VALUES (gen_random_uuid(), @org_id, @queue_id, @business_date, 1, NOW())
ON CONFLICT (queue_id, business_date)
DO UPDATE SET
    last_number = queue_daily_sequences.last_number + 1,
    updated_at = NOW()
RETURNING last_number INTO @next_seq;

-- 3. Increment queue revision for SignalR stale-event detection
UPDATE queues
SET revision = revision + 1
WHERE id = @queue_id AND organization_id = @org_id AND is_paused = false
RETURNING revision INTO @new_revision;

-- 4. Insert the new token (protected by partial unique active-token & sequence constraints)
INSERT INTO tokens (
    id, organization_id, branch_id, queue_id, customer_user_id,
    business_date, sequence_number, display_number, source_channel,
    status, idempotency_key, issued_at
) VALUES (
    @token_id, @org_id, @branch_id, @queue_id, @customer_user_id,
    @business_date, @next_seq, @prefix || '-' || LPAD(@next_seq::text, 3, '0'), 'QR',
    'Waiting', @idempotency_key, NOW()
);

-- 5. Append status history & transactional outbox event in the same transaction
INSERT INTO token_status_history (id, organization_id, token_id, from_status, to_status, action_name, actor_user_id, occurred_at)
VALUES (gen_random_uuid(), @org_id, @token_id, NULL, 'Waiting', 'Issued', @customer_user_id, NOW());

INSERT INTO outbox_messages (id, organization_id, event_type, aggregate_id, payload_json, status, next_attempt_at, created_at)
VALUES (gen_random_uuid(), @org_id, 'QueuePositionChanged', @queue_id, @outbox_payload_json, 'Pending', NOW(), NOW());

COMMIT;
```

**Why this prevents duplicate tokens under 100+ simultaneous requests:**
- `ON CONFLICT DO UPDATE` serializes concurrent increments on the single `(queue_id, business_date)` row, guaranteeing monotonically distinct `sequence_number` values (`D-025`, `D-026`, `D-027`).
- The partial unique index on `(queue_id, business_date, customer_user_id)` prevents a customer tapping from two devices simultaneously from receiving two active tokens.
- If the client retries after a network timeout with the same `idempotency_key`, the unique constraint on `(organization_id, customer_user_id, idempotency_key)` catches the retry and returns the previously issued token.

### 4.2 Concurrent Multi-Counter `Call Next` (`FOR UPDATE SKIP LOCKED`)

When Counter 01 and Counter 02 click `Call Next` in the same millisecond:

```sql
BEGIN;

-- Verify counter has an open session and no currently active token
-- (Partial unique index on tokens(counter_id) WHERE status IN ('Called', 'InService') also enforces this)

WITH next_token AS (
    SELECT t.id
    FROM tokens t
    WHERE t.organization_id = @org_id
      AND t.queue_id = @queue_id
      AND t.business_date = @business_date
      AND t.status = 'Waiting'
    ORDER BY t.sequence_number ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1
)
UPDATE tokens t
SET status = 'Called',
    counter_id = @counter_id,
    called_at = NOW()
FROM next_token nt
WHERE t.id = nt.id
RETURNING t.id, t.display_number, t.sequence_number;

-- Increment queue revision, insert token_status_history, audit_logs, and outbox_messages...
COMMIT;
```

- Counter 01 locks `D-025`; Counter 02 immediately **skips** locked `D-025` (`SKIP LOCKED`) and locks `D-026` without blocking or deadlocking.
- If `0` rows are returned, the backend rolls back cleanly and returns an explicit empty-queue response.

---

## 5. Backup, Recovery & Retention Strategy (`PROPOSED`)

| Aspect | Proposed Strategy | Operational Notes |
|---|---|---|
| **Logical & Physical Backups** | Automated daily `pg_dump` (custom format) + continuous WAL archiving / `pg_basebackup` for Point-in-Time Recovery (PITR) (`PROPOSED`). | Exact storage provider and schedule depend on final hosting decision (`OD-11`). |
| **Historical Data Retention** | Never purge completed/cancelled/expired tokens during daily rollover (`Details.md` Sec 5 & 11). | Enables customer history, operational analytics, and dispute auditing. |
| **Restore Drills** | Scheduled restore verification into an isolated test database before pilot launch (`Details.md` Sec 14 & 15). | Validates RPO/RTO and confirms migration integrity. |
| **Tenant Restore Trade-Off** | Under Shared DB (Option A), restoring a single tenant requires restoring to a temporary PostgreSQL instance and selectively exporting/replaying that `organization_id`'s rows (`Details.md` Sec 10). | Accepted trade-off for MVP cost efficiency. |

---

## Related Documentation

- [02 — Domain & Business Rules](./02-domain-and-business-rules.md) — Hierarchy, concurrency invariants, and state machine
- [03 — System Architecture](./03-system-architecture.md) — Clean Architecture layers and EF Core/Npgsql integration
- [05 — API & Integrations](./05-api-and-integrations.md) — Transactional outbox consumption, SignalR revisions, and API endpoints
- [06 — Security, Testing & Deployment](./06-security-testing-and-deployment.md) — RLS/isolation testing (`TC-01`–`TC-12`) and migration operations
- [07 — Roadmap & Open Decisions](./07-roadmap-and-open-decisions.md) — Open decisions `OD-01` (tenancy), `OD-04` (schema hierarchy), and scaffold discrepancies
