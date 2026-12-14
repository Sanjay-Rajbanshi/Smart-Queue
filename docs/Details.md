
PRODUCT DESIGN  /  ENGINEERING  /  IMPLEMENTATION
SmartQueue
Wait smarter, not longer.
Product requirements &
technical architecture report
A multi-tenant, QR-based customer flow platform
for service organizations in Nepal.
01
SCAN
02
JOIN
03
TRACK
VERSION 2.0  /  04 DECEMBER 2026
04
RETURN
Status: Planning specification • Pending team approval of open decisions
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION V2.0  •  DEC 2026
Planning document  |  Internal project reference 02
REPORT GUIDE
Contents
The specification organizes the product requirements, operational rules, technical architecture, and
delivery plan into a single reference. Proposed defaults are explicitly distinguished from decisions that
remain open.
SECTIO
N
TOPIC PAGE
01 Executive summary & product vision 3
02 System architecture & technology stack 4
03 Organization hierarchy & customer journey 5
04 Dynamic QR and secure joining 6
05 Concurrent token allocation & numbering 7
06 Staff-controlled queue & lifecycle 8
07 Queue position & notifications 9
08 Customer Android experience 10
09 Staff portal & public displays 11
10 PostgreSQL & multi-tenancy 12
11 Data model & integrity 13
12 Backend design & API contracts 14
13 Security & operational resilience 15
14 MVP scope & acceptance criteria 16
15 Delivery roadmap & testing 17
16 Commercial model & outstanding decisions 18
Scope: This report consolidates the original project proposal and subsequent product decisions. Task
allocation is intentionally excluded. Architecture defaults, pricing and policy proposals are subject to
review.
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 01 / SMARTQUEUE SPECIFICATION
Executive summary & product vision
SmartQueue is a digital customer queue management platform for banks, hospitals, clinics, government
offices and other service-oriented organizations. Customers visit an organization, scan a dynamic QR code,
obtain a digital token, track progress remotely and return when notified. Staff control the physical queue
through a desktop-oriented application.
Problem and opportunity
Conventional paper tokens and waiting-room displays require customers to remain nearby. Uncertain waits
contribute to crowding, wasted time, missed turns and limited operational visibility. SmartQueue does not
necessarily shorten service processing; it makes waiting time more usable and helps organizations manage
customer flow.
Product vision
One universal customer account and Android application across participating organizations, with secure,
fair queue joining, timely notifications and minimal staff friction. The platform should be affordable to
deploy, accessible to walk-in customers and designed for robust organizational isolation.
Initial target segments
Organization
Representative services
Banks
Hospitals & clinics
Deposits, withdrawals, customer service
General OPD, billing, registration, consultation
Diagnostic labs
Government & universities
Sample collection and report collection
Document processing, registration, fee payment
Service businesses
Vehicle servicing, insurance, telecommunications
Initial pilot: Prefer a small clinic, diagnostic laboratory or service center with no established digital queue
system. Avoid emergency triage and safety-critical prioritization in the MVP. Validate customer demand
and staff workflow before commercial expansion.
Planning document  |  Internal project reference
03
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 02 / SMARTQUEUE SPECIFICATION
System architecture & technology stack
Android application
Customer scan, track, alerts
Angular application
Staff, admin, public display
ASP.NET Core Web API
Authentication, queue engine, business rules
PostgreSQL
Authoritative state
SignalR
Live updates
Firebase FCM
Background push
All client applications use the backend. Neither client allocates token numbers nor accesses PostgreSQL
directly. The backend publishes live updates only after committed changes; the database remains
authoritative.
Layer
Selected / proposed technology
Customer application
Staff / administration / display
Java + XML (Android)
Angular, desktop-oriented browser; PWA or packaging later
API & architecture
Persistence
ASP.NET Core Web API (.NET 10); modular monolith, Clean Architecture
PostgreSQL, EF Core, Npgsql; pgAdmin
Identity & validation
Communications
ASP.NET Core Identity / JWT; FluentValidation
REST, SignalR, Firebase Cloud Messaging
Operations & testing
Serilog, BackgroundService, OpenAPI, xUnit, Testcontainers, Docker,
Git/GitHub
Technology stack is a planning baseline. Exact package versions and hosting choices will be validated during
implementation. No microservices are required for the MVP.
Planning document  |  Internal project reference
04
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 03 / SMARTQUEUE SPECIFICATION
Organization hierarchy & customer journey
SmartQueue platform
Global customer identity
ABC Bank
Example organization
Kathmandu branch
Physical location
Cash deposit
Service queue
Cash withdrawal
Service queue
An organization may have multiple branches. Departments group services; each service is linked to a queue
in the relevant branch. Multiple counters may serve a single queue. The exact department/service
relationship will be finalized in the schema.
Example: cash deposit at ABC Bank
Stage
Customer and system behavior
1. Arrive & scan
2. Confirm
At the branch, scan the dynamic Cash Deposit QR using the Android application.
View the branch, service, waiting count and active counters; confirm joining.
3. Receive token
4. Wait remotely
Backend validates the session and assigns D-025.
Track live queue position and leave the waiting area if desired.
5. Return
6. Receive service
Receive advance alerts and return before the turn.
Staff calls the token and starts service at an assigned counter.
7. Finish
Staff marks completed; token appears in history.
Customers without smartphones receive walk-in tokens from staff and use the same queue and numbering
sequence.
Planning document  |  Internal project reference
05
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 04 / SMARTQUEUE SPECIFICATION
Dynamic QR and secure joining
The QR credential identifies a branch and service queue, not a customer token. A shared dynamic QR can
be scanned by multiple customers concurrently. Individual joining sessions provide replay protection
without blocking other people.
Configuration
Proposed MVP default
QR scope
Rotation / validity
Organization, branch and service queue
Automatically renew every 30 seconds
Shared credential
Joining session
Multiple authenticated customers may scan
Customer-bound, single-use, valid for 60 seconds
Display
Validation
Physical monitor or staff screen
Server-side authenticity, expiry, scope, revocation and availability
Location verification
Not required initially
Dynamic QR display
Short-lived signed or opaque credential
Customer A
Session A
Customer B
Session B
Customer C
Session C
Validate and confirm
Single-use sessions bound to customer + queue
Security and usability rules
• A successful scan issues a session. The session remains usable until its expiry even if the displayed QR
rotates.
• QR renewal does not invalidate other customers’ valid scans. Do not embed customer information or
connection strings.
• Issue and validate credentials using server time; rate-limit requests and protect public display access.
Limitation: QR expiry reduces old screenshot reuse, but a live credential can still be shared remotely. QR
alone does not prove physical presence. GPS/BLE is deferred.
Planning document  |  Internal project reference
06
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 05 / SMARTQUEUE SPECIFICATION
Concurrent token allocation & numbering
If three customers confirm at the same time, all valid requests receive distinct tokens. Allocation order is
determined by server-side transactional allocation, not exact scan time. Network delays can affect
ordering.
Customer A
Confirm
Customer B
Confirm
Customer C
Confirm
ASP.NET Core + PostgreSQL
Atomic allocation and transaction
D-025
Issued once
D-026
Issued once
Token creation transaction
• Validate identity, session, queue availability and organizational scope.
D-027
Issued once
• Lock or atomically update the daily counter. Enforce active-token uniqueness and idempotency; return the
previous result for retries.
• Allocate number, insert token, consume the session and persist a queue event/outbox record in the same
transaction.
• Commit, then publish updates and return the result. Concurrent requests must not duplicate numbers.
Numbering and business day
Rule
Behavior
Scope
Format
Independent sequence per queue and business date
Service prefix + sequence; e.g. D-025, G-045
Identity
New day
Globally unique internal token ID; display numbers may repeat across dates/queues
Start at 001; retain historical tokens; no reuse of cancelled/skipped numbers
Time
Store timestamps in UTC; business date based on organization timezone (initially
Asia/Kathmandu)
Critical database invariants: unique (queue, business date, sequence); one eligible active token per customer
per queue; each join session consumed at most once.
Planning document  |  Internal project reference
07
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 06 / SMARTQUEUE SPECIFICATION
Staff-controlled queue & lifecycle
Staff actions are the authoritative signal of physical queue progression. Each operation validates
permissions and current state, commits changes and records audit history, then triggers live updates and
notifications.
Action
Expected behavior
Open / close counter
Call next
Enable or stop accepting assignments
Atomically assign next eligible waiting token
Start service
Complete / complete & next
Confirm customer is present; enter InService
Finish service; optionally assign next token atomically
Skip / recall
Cancel / walk-in
Skip absent customer; recall according to policy
Cancel eligible token or issue a physical token
Pause / resume
Temporarily suspend or restart queue progression
Waiting
Token issued
Called
Assigned counter
InService
Customer served
Completed
Service finished
Alternative flow: Called → Skipped → Called (recall). Cancelled and Expired are terminal outcomes when permitted. Recall is
an auditable operation, not necessarily a permanent status. All status transitions must be explicitly defined.
Multiple counters & fairness
Concurrent call-next operations must assign distinct eligible tokens. A token cannot be actively assigned to
two counters. Staff can skip after a configurable grace period; reinsertion/recall policy remains open.
Skipped tokens are never automatically marked completed.
Planning document  |  Internal project reference
08
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 07 / SMARTQUEUE SPECIFICATION
Queue position & notifications
Calculate queue position from actual eligible waiting tokens, not the difference between token numbers.
For D-025, if D-024 is waiting, D-022 is in service and D-021/D-023 are cancelled/skipped, the
waiting-ahead count is one; active service is tracked separately.
SignalR: live status
Authorized organization, branch, queue, counter and customer/token groups receive relevant events:
TokenCreated, TokenCalled, ServiceStarted, TokenCompleted, TokenSkipped, TokenRecalled,
TokenCancelled, QueueUpdated, CounterStatusChanged, QueuePaused and QueueResumed. On
reconnect, retrieve current state by REST and reject stale revisions.
FCM: advance notifications
Trigger
Example message
10 waiting ahead
5 waiting ahead
Your turn is approaching.
Please prepare to return.
2 waiting ahead
Token called
Your turn is very close.
Proceed to Counter 02.
Significant interruption
Queue is paused; check current status.
Thresholds are configurable. Detect crossing rather than equality, deduplicate per token and threshold,
prioritize the most urgent alert if several are crossed, and evaluate both on creation and on queue changes.
Persist outbox records in the queue transaction; background processing retries transient errors and
removes invalid device registrations.
Delivery caveat: Push notifications are not guaranteed. Show notification permission status, allow status
refresh and resynchronize when reopened. Log attempts and failures without claiming a notification was
read.
Optional wait-time prediction
A baseline is preceding customers × average service duration ÷ active counters. Refine with remaining
active service time, counter capacity and pauses; show estimates, never guarantees. Advanced prediction
and user-selected return lead time are future enhancements.
Planning document  |  Internal project reference
09
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 08 / SMARTQUEUE SPECIFICATION
Customer Android experience
The Android application is the universal customer interface. Customers use one account at any
participating organization. The initial native implementation uses Java and XML.
Screen map
Screen
Purpose
Splash / login / registration
Home
Initialize, authenticate, create account
Active tokens, QR scanner access
QR scanner
Service confirmation
Read short-lived QR credential
Verify branch, service, waiting count and active counters
Digital token
Notifications
Live status, waiting ahead, assigned counter, cancellation
Advance alerts and token calls
Token history
Profile
Previous organization, service, date and status
Manage account and notification preferences
Illustrative digital token
ABC BANK / CASH DEPOSIT
Branch
Status
D-025
Kathmandu
Waiting
Waiting ahead
Notification status
19
Enabled
Counter
Assigned when called
Mobile behavior
• Use authenticated REST for joining and status retrieval; SignalR for foreground updates; FCM for
background alerts.
• Handle QR expiry, reconnects, duplicate submissions and revoked permissions with clear recovery
instructions.
• Keep personal data minimal. Offer cancellation when eligible and preserve token history.
App-free mobile web access is a future enhancement. The MVP remains Android-first, with staff-created
walk-in tokens for non-smartphone customers.
Planning document  |  Internal project reference
10
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 09 / SMARTQUEUE SPECIFICATION
Staff portal & public displays
The Angular application can serve staff, administrators and public screens from one codebase. Staff work
at desktop counters; a browser-based deployment avoids separate desktop installation overhead.
Staff dashboard
• Display current token, active counter, upcoming tokens, waiting count, completed/skipped totals and
queue state.
• Make call next, start service, complete and next, skip, recall and walk-in issuance accessible without
unnecessary navigation.
• Prevent double submission and display actionable errors when the queue is empty, paused or
unauthorized.
Administration
Manage organization and branches, departments/services, counters, staff accounts, scoped roles,
operating hours, QR/public displays, prefixes, notification thresholds, and grace periods.
Public displays
QR display
Branch and service name; QR rotation countdown;
availability; waiting count.
Use existing compatible monitor or TV.
Live token display
Now serving token and counter; real-time
synchronization; optional sound announcements later.
No customer names, account details or medical
information.
Physical and digital queue integration
Receptionists issue walk-in tokens for customers without smartphones. Printed tokens are optional
depending on hardware. Both channels share the same queue, daily sequence, ordering and eligibility rules.
Existing queue-system integration is out of MVP scope. When introduced, avoid requiring staff to update
two systems manually; use supported APIs or integration adapters.
Planning document  |  Internal project reference
11
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 10 / SMARTQUEUE SPECIFICATION
PostgreSQL & multi-tenancy
PostgreSQL replaces the SQL Server choice in the original proposal. EF Core with Npgsql supports
persistence. The tenancy model remains a decision to be finalized before database implementation.
Option A — Shared database (recommended MVP)
ASP.NET Core backend
Trusted tenant context
smartqueue
Shared PostgreSQL database
Tenant A
Scoped records
Tenant B
Scoped records
Option B — Database per organization
ASP.NET Core backend
Tenant C
Scoped records
Tenant routing
smartqueue_master
Organization registry / mappings / global identity
org_001
Operational DB
org_002
Operational DB
Consideration
Shared
org_003
Operational DB
Per organization
Provisioning & migrations
Physical isolation
Simpler
Logical isolation
More operational work
Separate databases
Backup / recovery
MVP cost and complexity
Shared; tenant restore harder
Lower
Organization-specific options
Higher
Recommendation, not final decision: shared database with enforced tenant scopes and database
constraints; consider PostgreSQL row-level security as defense in depth. Global customer identity must
work across tenants. Never expose database routing or credentials to clients.
Planning document  |  Internal project reference
12
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 11 / SMARTQUEUE SPECIFICATION
Data model & integrity
Entity / group
Responsibility
Organizations, Branches, Departments
Services, Queues, Counters
Organization registry and physical hierarchy
Service configuration and counter allocation
Users, CustomerProfiles
StaffMemberships, Roles, Permissions
Global identity and customer details
Scoped staff authorization
CounterAssignments, CounterSessions
QueueDailySequences
Staff, service and operating counter state
Atomic business-day token counters
QrCredentials, QueueJoinSessions
Tokens, TokenStatusHistory
Short-lived QR and one-time customer session
Token records, status transitions and audit history
DeviceRegistrations, NotificationLogs
OutboxMessages, AuditLogs
Push registration, attempts and status
Durable event processing and operational audit
Database integrity
• Unique queue/date/number constraint; global token IDs.
• Unique active customer/queue constraint; active assignment uniqueness for tokens and counters.
• Transactional single-consumption of joining sessions and idempotent result handling.
• Foreign keys and tenant-consistent relationships; historical records retained.
• Use appropriate indexes for queue ordering, active token lookup, outbox polling and history.
The entity list is conceptual, not a finalized ERD. Finalize identifiers, relationship cardinalities, state
transitions, indexes and tenant-aware constraints before generating migrations.
Planning document  |  Internal project reference
13
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 12 / SMARTQUEUE SPECIFICATION
Backend design & API contracts
Use Clean Architecture principles in a modular monolith: API (controllers, hubs, middleware), Application
(use cases, interfaces, validation), Domain (entities, rules, events), Infrastructure (persistence, identity,
Firebase, tenancy, jobs), and unit/integration tests.
API area
Proposed routes (relative to /api)
Authentication
QR / join
POST /auth/register, /auth/login, /auth/refresh; GET /auth/me
GET /services/{serviceId}/qr; POST /queue-join-sessions
Customer tokens
Queue
POST /tokens; GET /tokens/{tokenId}, /tokens/my-active, /tokens/history; POST
/tokens/{tokenId}/cancel
GET /queues/{queueId}; POST /queues/{queueId}/pause, /resume
Counters
Token staff actions
POST /counters/{counterId}/open, /close, /call-next, /complete-and-next
POST /tokens/{tokenId}/start, /complete, /skip, /recall
Notifications
POST /devices; DELETE /devices/{deviceId}; GET /notifications
Contract conventions
• Agree request/response DTOs, error codes, authentication, idempotency keys, pagination and SignalR
event payloads before client integration.
• Authorize each operation and resolve tenant context on the server. QR endpoints must be restricted to
approved display contexts.
• Add administration and walk-in endpoints during contract design. Publish OpenAPI and version contracts
as needed.
Repository organization
Suggested repositories: smartqueue-backend, smartqueue-web, smartqueue-android and
smartqueue-docs. Keep product requirements, business rules, ER diagrams, API contracts, architecture
decisions, tests and deployment guides under version control.
All routes are proposed. The final API contracts, data model and architecture decisions must be reviewed
before independent client implementation.
Planning document  |  Internal project reference
14
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 13 / SMARTQUEUE SPECIFICATION
Security & operational resilience
Security and authorization
Use HTTPS, secure password hashing, access/refresh token management, request validation, rate limiting,
secret management, audit logs and backups. Minimize personal data and avoid bank account details,
transactions or medical records.
Role
Scope
Platform administrator
Organization administrator
Platform-wide organization registry and configuration
Organization-wide administration
Branch administrator
Receptionist
Assigned branch
Walk-in issuance and permitted queue actions
Counter staff
Customer
Authorized counter / service operations
Own tokens and profile
Display client
Permitted public data only
Operational edge cases
Event
Expected behavior
Expired QR / duplicate request
Concurrent counter calls
Scan renewed code; return existing token on retry
Assign distinct eligible tokens
Customer absent or cancels
Counter closes / queue empty
Apply grace/recall policy; recompute positions
Update capacity; return explicit empty-queue response
Disconnect / restart
FCM failure
Recover committed state; refresh and reconnect
Log, retry eligible failures; allow direct status lookup
Closing / new business date
Cross-tenant access
Apply closing policy; new sequence; preserve history
Deny and audit where appropriate
Planning document  |  Internal project reference
15
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 14 / SMARTQUEUE SPECIFICATION
MVP scope & acceptance criteria
MVP scope
Area
Included
Customer
Organization
Login, QR scan, confirmation, digital token, live status, notifications, eligible
cancellation, history
Branches, services, counters, staff, QR display, staff actions, walk-ins, live public
display, basic statistics
Backend
PostgreSQL, tenancy, scoped auth, concurrent allocation, queue state, SignalR, FCM,
durable events, audit, tests
Excluded initially: GPS/BLE, facial recognition, remote joining, AI prediction, appointments, subscription
payments, enterprise integrations, SMS/WhatsApp, iOS, microservices, advanced analytics and specialized
kiosks. App-free access and personalized lead times are future work.
Pilot acceptance criteria
• Organizations, branches, queues, counters and staff can be configured; scoped authorization and isolation
tests pass.
• QR renews automatically and supports simultaneous scans; repeated requests cannot issue duplicate
tokens.
• Multiple counters call next safely; staff can start, complete, skip and recall; walk-ins share the same queue.
• Customers and public displays receive live updates; background notification attempts and failures are
processed reliably.
• Reconnection retrieves authoritative state; historical data survives business-day changes and backend
restarts.
• Critical transitions and concurrency paths have automated coverage; backup and recovery procedures are
documented.
Pilot readiness requires a complete end-to-end journey and verified operational reliability, not merely
finished screens.
Planning document  |  Internal project reference
16
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 15 / SMARTQUEUE SPECIFICATION
Delivery roadmap & testing
Phase
Delivery objective
1. Product validation
2. Backend foundation
Interview potential clients; finalize workflows, policies, MVP, tenancy, ERD and
contracts.
Solution, PostgreSQL, migrations, identity, authorization, organization
hierarchy.
3. Queue engine
4. Client applications
QR credentials, join sessions, sequences, transitions, multi-counter
concurrency.
Android and Angular against agreed API contracts; public display.
5. Real-time synchronization
6. Notifications
SignalR groups, queue updates, revisions and reconnects.
FCM registration, threshold evaluation, durable outbox, retries.
7. Verification
8. Pilot deployment
Unit, integration, end-to-end, concurrency, tenancy and failure testing.
Configure one organization, train staff, observe use and refine.
Testing priorities
• Concurrent token creation and idempotent retry; same customer submitting from two devices.
• Simultaneous call-next, invalid transitions, skip/recall, empty queues and business-date rollover.
• QR/session expiry, unauthorized cross-tenant access, SignalR reconnects, stale revisions and notification
failure.
• Real staff usability, physical/digital fairness, and backup/restore drills.
Deployment approach
Develop locally with free development tools and Docker. Before launch, plan domain, backend/web
hosting, managed or self-hosted PostgreSQL, HTTPS, monitoring, backups, database migrations and
incident support. Production costs remain unvalidated.
Planning document  |  Internal project reference
17
SMARTQUEUE  /  PRODUCT & TECHNICAL SPECIFICATION
V2.0  •  DEC 2026
SECTION 16 / SMARTQUEUE SPECIFICATION
Commercial model & outstanding decisions
SmartQueue may operate as a subscription-based B2B SaaS. The pricing below is illustrative and has not
been validated against customer demand or operating costs.
Plan
Monthly price (NPR)
Target
Basic
Standard
999
2,499
Small clinics/service centers
Medium organizations
Premium
Enterprise
4,999+
Custom
Larger organizations
Large institutions
Additional revenue may come from setup, training, custom branding, integration, hardware installation and
support. Commercial expansion can add app-free access, multilingual support, estimates, analytics, billing,
enterprise isolation and existing queue system adapters.
Outstanding decisions before implementation
• Shared database vs database per organization; final data model and API contracts.
• Customer authentication and phone verification; whether to permit simultaneous active tokens across
services.
• Grace period, recall/reinsertion policy, closing/overnight handling, cancellation and priority rules.
• Printing needs, desktop packaging, final permissions and pilot organization.
• Hosting, ownership/IP and revenue-sharing arrangements; pricing validation.
Conclusion
SmartQueue combines secure QR joining, staff-controlled progression, transactional queue management,
real-time tracking and timely alerts. Build the smallest reliable product that solves the operational problem;
validate in a pilot before investing in advanced features.
SmartQueue — Wait smarter, not longer. The customer should spend their time living, working and
completing other activities, not unnecessarily watching a token display.
Planning document  |  Internal project reference
18