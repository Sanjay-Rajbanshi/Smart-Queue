# SmartQueue — Technical Documentation Index

> *"Wait smarter, not longer."*  
> **Primary Specification:** [Details.md](./Details.md) (SmartQueue Product Requirements & Technical Architecture Specification V2.0, 04 December 2026) | [SmartQueue_Complete_Project_Report.pdf](./SmartQueue_Complete_Project_Report.pdf)

---

## 1. Introduction & Product Purpose

**SmartQueue** is a multi-tenant, QR-based customer queue management platform designed initially for service organizations in Nepal—including banks, hospitals, clinics, diagnostic laboratories, government/university offices, and service centers.

Conventional paper token slips and lobby waiting rooms force customers to remain physically nearby because wait progress is opaque. SmartQueue solves this by letting customers scan a short-lived dynamic QR code on-site, receive a digital token, leave the crowded waiting area while tracking live queue progress, and return when notified. Customers without smartphones receive staff-issued walk-in tokens that share the exact same queue and FIFO ordering.

---

## 2. Main System Capabilities (`PROPOSED`)

- **Customer Experience (Android — Java + XML):** Universal customer account across participating organizations, dynamic QR scanning, branch/service confirmation, digital token tracking, real-time position updates, threshold-based background push alerts, eligible token cancellation, and cross-organization token history.
- **Organization & Staff Portal (Angular — Desktop Browser):** Multi-branch service/queue/counter administration, staff role scoping, one-click counter operations (`Call Next`, `Start Service`, `Complete`, `Complete & Next`, `Skip`, `Recall`, `Pause`/`Resume`), walk-in token issuance, rotating QR display screens, and zero-PII live public token boards.
- **Backend Queue Engine (ASP.NET Core .NET 10 + PostgreSQL):** Multi-tenant data isolation, server-authoritative token sequencing per queue and `Asia/Kathmandu` business date, multi-counter concurrency safety (`FOR UPDATE SKIP LOCKED`), post-commit SignalR broadcasting, and transactional outbox delivery to Firebase Cloud Messaging (FCM).

---

## 3. Proposed Technology Stack

> **Important:** The stack below reflects the V2.0 planning baseline (`PROPOSED`). Only items verified in the current repository are marked `IMPLEMENTED`.

| Component | Technology | Current Repository Status |
|---|---|---|
| **Customer Application** | Android — Java + XML | `IMPLEMENTED` (early UI + CameraX 1.7.0 / ML Kit 17.3.0 QR scanner scaffold; not yet wired to backend) |
| **Staff / Admin / Public Display** | Angular (desktop-oriented browser) | `PROPOSED` (no web project in repository yet) |
| **Backend API & Architecture** | ASP.NET Core Web API (.NET 10) — Modular Monolith, Clean Architecture | `IMPLEMENTED` (`net10.0` 4-project solution + `GET /api/health` only) |
| **Database & ORM** | PostgreSQL + Entity Framework Core + Npgsql | `PROPOSED` (existing scaffold still references `SqlServer` 10.0.0 and empty `SmartQueueDbContext`) |
| **Authentication & Validation** | ASP.NET Core Identity + JWT; FluentValidation | `PROPOSED` |
| **Real-Time & Push** | SignalR; Firebase Cloud Messaging (FCM) | `PROPOSED` |
| **Logging & Background Jobs** | Serilog; `.NET BackgroundService` | `PROPOSED` |
| **API Docs, Testing & DevOps** | OpenAPI; xUnit + Testcontainers; Docker, Git/GitHub | `IMPLEMENTED` (`AddOpenApi` & Git/GitHub); `PROPOSED` (`SmartQueue.Tests` & Docker) |

---

## 4. High-Level Architecture Summary

SmartQueue uses a **backend-authoritative Modular Monolith** organized into Clean Architecture layers (`SmartQueue.Api`, `SmartQueue.Application`, `SmartQueue.Domain`, `SmartQueue.Infrastructure`, and `SmartQueue.Tests`):

- Clients **never** connect directly to PostgreSQL and **never** assign token numbers.
- PostgreSQL is the single source of truth for daily queue counters, token lifecycles, single-use joining sessions, and durable outbox records.
- Real-time SignalR broadcasts and FCM outbox notifications are emitted **strictly after** database commits, and client reconnection always resynchronizes authoritative state over REST using monotonic queue `revision` numbers.
- No microservices are required for the MVP (`DEFERRED`).

---

## 5. Documentation Navigation

| Document | Title & Purpose | Target Audience |
|---|---|---|
| [**01 — Product Requirements**](./01-product-requirements.md) | Vision, Nepal target segments & examples, customer/staff/admin journeys, functional & non-functional requirements, MVP scope vs deferred features, and pilot acceptance criteria. | All team members, PMs, UX/UI, QA |
| [**02 — Domain & Business Rules**](./02-domain-and-business-rules.md) | Organization hierarchy (`Org -> Branch -> Dept -> Service -> Queue -> Counter`), 30s QR / 60s single-use session workflow, concurrent token allocation, 7-state queue lifecycle, multi-counter fairness, and waiting-ahead calculation. | Backend, Android, Angular, QA |
| [**03 — System Architecture**](./03-system-architecture.md) | System topology, Clean Architecture layers & dependency rules, Modular Monolith rationale, Android & Angular architectures, concrete use-case flows, and codebase gap analysis. | Architects, Backend, Mobile, Web |
| [**04 — Database & Multi-Tenancy**](./04-database-and-multi-tenancy.md) | Shared DB vs DB-per-Org multi-tenancy, 4-layer tenant isolation (query filters + RLS + composite FKs), full 22-entity conceptual schema & ERD, PostgreSQL atomic sequence & `SKIP LOCKED` SQL, and backup/recovery. | Database Architects, Backend |
| [**05 — API & Integrations**](./05-api-and-integrations.md) | REST conventions, full proposed endpoint catalog with JSON payloads/errors, 11 SignalR events & reconnect sync, FCM threshold-crossing/dedup rules, and Transactional Outbox worker flow. | Backend, Android, Angular |
| [**06 — Security, Testing & Deployment**](./06-security-testing-and-deployment.md) | Identity/JWT, 7-role scoped RBAC, tenant/QR/privacy controls, xUnit + Testcontainers strategy, 12 practical test cases (`TC-01`–`TC-12`), local Docker setup, migrations, and production checklist. | Security, QA, DevOps, Backend |
| [**07 — Roadmap & Open Decisions**](./07-roadmap-and-open-decisions.md) | 8-phase delivery plan, pilot readiness checklist, 12-item Open-Decision Register (`OD-01`–`OD-12`), Architecture Decision Records (`ADR-001`–`007`), source/codebase inconsistencies, and Requirements Traceability Matrix. | Tech Leads, Founders, All Devs |
| [**08 — Implementation Guide**](./08-implementation-guide.md) | Step-by-step parallel build plan for the 3-person team (Person 1 Android, Person 2 Backend, Person 3 Angular), ordered module steps, contract/DB dependencies, Git workflow, `IC-1`–`IC-6` checkpoints, and pilot launch checklist. | All 3 Developers (P1, P2, P3) |
| [**Details.md**](./Details.md) | Unmodified plain-text V2.0 Product & Technical Specification (04 Dec 2026). Primary source of truth for requirements. | Reference |

---

## 6. Diagram Directory

All 12 architecture, domain, data, integration, and execution Mermaid diagrams live directly inside their relevant technical documents:

| # | Diagram | Type | Document |
|---|---|---|---|
| 1 | Overall System Architecture | `flowchart` | [03 — System Architecture](./03-system-architecture.md#11-overall-system-architecture-diagram-proposed) |
| 2 | Clean Architecture & Layer Dependencies | `flowchart` | [03 — System Architecture](./03-system-architecture.md#41-clean-architecture--dependency-direction) |
| 3 | Organization Hierarchy | `flowchart` | [02 — Domain & Business Rules](./02-domain-and-business-rules.md#12-organization-hierarchy-diagram-proposed) |
| 4 | Customer QR & Concurrent Joining Flow | `sequenceDiagram` | [02 — Domain & Business Rules](./02-domain-and-business-rules.md#23-customer-qr--concurrent-joining-flow-proposed) |
| 5 | Concurrent Token Allocation Sequence | `sequenceDiagram` | [02 — Domain & Business Rules](./02-domain-and-business-rules.md#33-concurrent-token-allocation-sequence-proposed) |
| 6 | Queue Lifecycle State Machine | `stateDiagram-v2` | [02 — Domain & Business Rules](./02-domain-and-business-rules.md#42-queue-lifecycle-state-machine-proposed) |
| 7 | Multiple-Counter Workflow | `sequenceDiagram` | [02 — Domain & Business Rules](./02-domain-and-business-rules.md#52-multiple-counter-workflow-diagram-proposed) |
| 8 | Multi-Tenant Architecture (Option A vs Option B) | `flowchart` | [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md#13-multi-tenant-architecture-diagram-proposed-vs-open) |
| 9 | Proposed Entity Relationship Diagram (22 Entities) | `erDiagram` | [04 — Database & Multi-Tenancy](./04-database-and-multi-tenancy.md#3-proposed-entity-relationship-diagram-proposed) |
| 10 | SignalR Communication & Reconnect Flow | `sequenceDiagram` | [05 — API & Integrations](./05-api-and-integrations.md#34-signalr-communication--reconnect-flow-diagram-proposed) |
| 11 | Transactional Outbox & FCM Notification Workflow | `sequenceDiagram` | [05 — API & Integrations](./05-api-and-integrations.md#43-outbox--notification-workflow-diagram-proposed) |
| 12 | Parallel Execution & Integration Flow (3-Developer Team) | `flowchart` | [08 — Implementation Guide](./08-implementation-guide.md#13-parallel-execution--integration-flow-proposed) |

---

## 7. Project Documentation & Implementation Status

Every item across this documentation uses one of five explicit status labels:

| Label | Meaning in SmartQueue Docs |
|---|---|
| `IMPLEMENTED` | Verified directly in `Backend/SmartQueue/` or `Android/SmartQueue/` (e.g., `.NET 10` solution scaffold, `GET /api/health`, 8 early domain classes, Android local profile + CameraX/ML Kit QR scanner UI). |
| `PROPOSED` | Recommended V2.0 architecture, schema, API contract, or workflow pending formal team approval and implementation. |
| `OPEN` | Unresolved product, schema, operational, or commercial decision requiring team/stakeholder alignment (`OD-01`–`OD-12`). |
| `DEFERRED` | Explicitly excluded from the MVP (e.g., GPS/BLE, iOS, microservices, AI wait prediction, SMS/WhatsApp, online billing). |
| `APPROVED` | Formally approved by the team (none currently marked approved; V2.0 remains a planning specification). |

---

## 8. New Developer Reading Path

1. Start with [**01 — Product Requirements**](./01-product-requirements.md) to understand the user journeys and MVP boundaries.
2. Read [**02 — Domain & Business Rules**](./02-domain-and-business-rules.md) to learn QR rotation, daily token sequences, and the queue state machine.
3. Review [**03 — System Architecture**](./03-system-architecture.md) and [**04 — Database & Multi-Tenancy**](./04-database-and-multi-tenancy.md) before touching `Backend/SmartQueue/`.
4. Use [**05 — API & Integrations**](./05-api-and-integrations.md) when building Android, Angular, SignalR, or FCM integrations.
5. Check [**06 — Security, Testing & Deployment**](./06-security-testing-and-deployment.md) and [**07 — Roadmap & Open Decisions**](./07-roadmap-and-open-decisions.md) for required concurrency tests (`TC-01`–`TC-12`), open decisions, and known scaffold gaps.
6. Follow [**08 — Implementation Guide**](./08-implementation-guide.md) for your role's step-by-step build order, Git branching rules, and team integration checkpoints (`IC-1`–`IC-6`).
