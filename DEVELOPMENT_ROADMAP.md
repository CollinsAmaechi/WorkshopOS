# WorkshopOS — Project Milestones & Development Roadmap

**Status:** Authoritative development roadmap  
**Current position:** Milestones 8–11 implemented with focused verification; M12 technician reporting and maintenance assignment are implemented with focused live verification; production readiness is not implied  
**Current milestone:** Milestone 12 — Complete Workshop Operations  
**Architecture:** Modular monolith

This document is the source of truth for WorkshopOS milestone sequencing and target architecture. Completion labels describe the implementation state established during development; they do not imply production readiness.

---

## 1. Project objective

Build WorkshopOS into a secure, multi-tenant workshop management platform with separate customer and staff access boundaries.

### Architecture decision

WorkshopOS will remain a **modular monolith**:

- One Express backend.
- One PostgreSQL database.
- Separate API modules.
- Separate authentication contexts.
- Separate authorization rules for staff, customers and public access.

The backend will not be split into two independently deployed services at this stage.

---

## 2. Completed or established milestones

### Milestone 1 — Project foundation

**Status: Completed**

- React 19, TypeScript and Vite frontend.
- Express and TypeScript backend.
- PostgreSQL database.
- Prisma ORM.
- Backend and frontend development environments configured.

### Milestone 2 — Authentication

**Status: Implemented; debugging and security review remain**

- User registration and login.
- Password hashing with bcrypt.
- JWT authentication.
- HTTP-only authentication cookies.
- Current-user endpoint and logout.

**Outstanding:** Existing login error handling requires debugging and security review.

### Milestone 3 — Workshop management

**Status: Implemented**

- Workshop creation and retrieval.
- Workshop membership.
- Owner, manager, technician and storekeeper roles.
- Workshop-specific permission middleware.

### Milestone 4 — Work orders

**Status: Implemented**

- Work-order creation, retrieval, updates and deletion.
- Technician assignment requests.
- Owner/manager assignment approval and rejection.
- Technician work-order status updates.
- Work-order status transition enforcement.

### Milestone 5 — Workshop operations

**Status: Core implementation in place; further implementation and security review required**

- Customer management CRUD.
- Work-order tasks.
- Inventory and stock-management structures.
- Asset and maintenance structures.
- Supply-request database structures.

Some operational modules still require full implementation and security auditing before they can be considered production-ready.

### Milestone 6 — Staff invitations

**Status: Implemented and tested**

- Owner-generated invitation codes.
- Role-specific invitations.
- Expiration dates.
- Hashed invitation-code storage.
- Single-use invitation enforcement.
- Unauthorized staff invitation creation rejected.

### Milestone 7 — Customer portal database foundation

**Status: Migration completed**

- Customer accounts linked to workshop-specific customer profiles.
- Customer service requests.
- Preferred technicians.
- Service-request statuses.
- Work orders linked to customer service requests.
- Supply-request relationships.
- Prisma migration successfully applied.

The existing staff API has also passed TypeScript compilation, and the API health endpoint has returned a successful database connection.

**Important:** Milestones 1–7 are implemented or established to varying degrees. This status does not imply production readiness or that every feature has passed comprehensive authorization and functional testing.

---

## 3. Remaining development roadmap

### Milestone 8 — Backend security architecture

**Status: Completed — implementation and focused verification passed**

**Objective:** Separate customer and staff authorization boundaries.

- Introduce /api/staff/*, /api/customer/* and /api/public/*.
- Separate customer and staff authentication contexts.
- Introduce separate JWT audiences and signing secrets.
- Persist an account type so customer credentials cannot be exchanged for a staff session (and vice versa).
- Create dedicated customer and staff authentication middleware.
- Preserve existing working staff operations during migration.
- Enforce workshop membership and role permissions.
- Prevent customers from accessing staff endpoints.
- Add account ownership checks and secure response filtering.

### Milestone 9 — Customer backend

**Status: Completed — implementation, focused live API verification, automated auth-context tests and backend build passed**

**Objective:** Build the complete customer-facing API.

- Customer registration and login.
- Customer profile creation and management.
- Public workshop discovery.
- Public technician listings.
- Customer service-request submission.
- Preferred technician selection.
- Customer service-request history.
- Repair progress tracking.
- Customer request cancellation where permitted.

**Completed verification (2026-11-20):** Customer account/workshop profile operations, request submission/history, staff-only review boundary, acceptance with transactional work-order creation, customer visibility of the work order, pending cancellation, rejection, and rejection of cancellation after acceptance were exercised successfully. The backend auth-context suite passed 7/7 and `tsc -b` passed. Broader IDOR and cross-workshop testing remains in Milestone 14.

### Milestone 10 — Service-request approval workflow

**Status: Completed — implementation, backend build and focused live endpoint verification passed (2026-11-20)**

**Objective:** Connect customers with workshop operations.

- Owners/managers view incoming requests.
- Review customer information and requested services.
- Approve or reject requests.
- Review preferred technician selections.
- Assign an appropriate technician.
- Automatically create a work order when accepted.
- Update customer tracking information.
- Ensure acceptance and work-order creation happen transactionally.

**Completed verification:** Staff request detail endpoint returned the expected request, customer details and linked OPEN work order in the live Codespace after rebuilding the Docker server container. Backend TypeScript build completed without errors. Core approval/rejection and transactional work-order creation paths were exercised during Milestone 9 verification. The demo accepted request has no assigned technician; assignment remains supported as an optional input during approval. Broader automated workflow and security coverage remains scheduled for Milestone 14.

### Milestone 11 — Supply and inventory workflow

**Status: Implemented; backend build and focused live happy-path verification passed (2026-11-20)**

**Objective:** Complete workshop resource management.

- Technicians request supplies for work orders assigned to them.
- Storekeepers, owners and managers have appropriate review/issuance permissions.
- Approve or reject supply requests.
- Issue approved supplies.
- Automatically record linked stock movements.
- Prevent issuing more stock than is available.
- Track supply usage against work orders.

**Implemented workflow:** Supply-request validation, service, controller and staff routes; workshop-scoped listing/detail; technician request creation; OWNER/MANAGER review; STOREKEEPER/OWNER/MANAGER issuance; transactional inventory decrement, ISSUED status update and linked OUT stock movement.

**Focused live verification (2026-11-20):** Backend TypeScript build passed. In the live Codespace, a technician submitted a request for 2 units of Demo Engine Oil against an assigned work order; the owner approved and issued it. The API confirmed PENDING → APPROVED → ISSUED, inventory quantity 10 → 8, and a linked OUT movement for quantity 2.

**Verification boundary:** Negative paths, complete role-boundary coverage, concurrency, IDOR and cross-workshop testing remain scheduled for Milestone 14. Production readiness is not implied.

### Milestone 12 — Complete workshop operations

**Status: Completed — implementation and focused live API verification passed (2026-11-21)**

**Objective:** Complete the staff-side operational workflows.

**Implemented scope:**
- Technician task management and assignment workflows.
- Workload monitoring and technician performance reporting.
- Asset management and maintenance scheduling/assignment.
- Inventory-movement and maintenance operational reports.
- Persistent, paginated workshop Activity History.
- Transactional activity logging across work orders, inventory and stock movements, assets, customers, suppliers, supply requests, maintenance, work-order assignments, tasks, workshop invitations/membership and customer service requests.
- Actor attribution for staff and customer actions.

**Verification:**
- Backend authentication-context tests: 7 passed, 0 failed.
- Backend TypeScript build (`tsc -b`) passed after the consolidated Activity History workflows.
- Live owner-authenticated report endpoints returned HTTP 200 for inventory movements and maintenance.
- Live Activity History checks covered create/update/delete/status-change events across operational modules and the supply, technician-assignment and customer-service-request workflows.
- The consolidated assignment/customer Activity History query returned all nine expected records with correct actor attribution.
- Supply issuance was verified to decrement inventory transactionally and create its linked OUT stock movement.

**Verification boundary:** These are focused build, automated authentication-context and manual live API checks. Broader OWASP ZAP, IDOR, cross-account, cross-workshop, concurrency and role-boundary testing remains assigned to M14. M12 completion is not production security sign-off.

**Scope note:** Notification delivery is deferred as a separate enhancement; it is not represented as implemented by the M12 Activity History verification.

### Milestone 13 — Frontend completion

**Status: In progress — frontend implementation and integration underway**

**Objective:** Complete and integrate both applications.

- Owner dashboard.
- Manager dashboard.
- Technician dashboard.
- Storekeeper dashboard.
- Customer portal.
- Customer service-request tracking.
- Responsive layouts.
- Loading, empty, success and error states.
- Connect all interfaces to their appropriate API boundaries.

### Milestone 14 — Security testing and quality assurance

**Objective:** Validate the application before production.

- OWASP ZAP security testing.
- Authentication and authorization testing.
- IDOR testing.
- SQL injection and input validation checks.
- CSRF and CORS testing.
- Rate-limit testing.
- Cross-workshop data-isolation testing.
- API integration testing.
- Fix and retest identified vulnerabilities.

### Milestone 15 — Production preparation

**Objective:** Prepare WorkshopOS for real workshop customers.

- Production environment configuration.
- HTTPS and secure cookies.
- Database backup and recovery.
- Logging and monitoring.
- Deployment.
- Error tracking.
- Performance optimization.
- Final production security review.

---

## 4. Target backend architecture

The target structure is an architectural direction, not a claim that all folders or files already exist.

The implementation will retain one Express application and one PostgreSQL database, with clearly separated staff, customer and public API modules, authentication contexts and authorization rules.

Route boundaries must be reinforced by middleware, service-level authorization, ownership checks, workshop membership checks and secure response filtering. Route prefixes alone are not a security boundary.

---

## 5. Development rules

1. Complete one milestone before moving to the next.
2. Never break an already-working feature to introduce a new one.
3. Use complete file replacements where necessary.
4. Run TypeScript compilation and production builds after significant changes.
5. Test API endpoints before connecting their frontend screens.
6. Do not introduce unnecessary database migrations.
7. Update PROJECT_STATE.md, SESSION_LOG.md and CHANGELOG.md as milestones progress.
8. Do not declare a feature complete until its relevant authorization and functional tests pass.

---

## 6. Current project position and immediate next action

**Current position:** Milestones 9–12 are implemented with focused verification. M12 Activity History, operational reports, technician-performance reporting and maintenance assignment are included in the completed backend scope. M13 frontend completion is now in progress. Production readiness is not implied.

**Current milestone:** Milestone 13 — Frontend completion.

**Immediate task:** Complete and integrate the owner, manager, technician, storekeeper and customer interfaces against their respective API boundaries. Preserve the existing application architecture, verify responsive layouts and implement consistent loading, empty, success and error states. M14 remains the dedicated security-testing milestone.

---

## 7. Roadmap maintenance

This document is the authoritative milestone roadmap. Update milestone status only when the relevant implementation, functional checks and authorization tests support the status change.

Keep PROJECT_STATE.md aligned with the current implementation state, record development work in SESSION_LOG.md, and record notable changes in CHANGELOG.md.

### Milestone 12 progress — 2026-11-20

**Implemented and focused live-verified:** manager-protected technician-performance report at `GET /api/staff/workshops/:workshopId/reports/technician-performance`.

- Aggregates per-technician work-order totals, overdue/completed counts, completion rate and status breakdowns.
- Includes task and maintenance totals with status breakdowns.
- Backend TypeScript build passed; Docker server rebuild/restart succeeded; live owner-authenticated endpoint request returned success.
- Demo data returned 2 OPEN work orders, 0 overdue, 0 completed, 0% completion rate, 0 tasks and 0 maintenance records for the demo technician.

**Milestone 12 remains in progress.** Continue by inspecting existing asset and maintenance workflows, then implement only missing reporting and activity/notification capabilities. Manager-specific authorization tests, negative-path/aggregation edge cases and broader M14 security testing remain outstanding.


### Milestone 12 progress update — 2026-11-20

**Maintenance assignment on creation and update — implemented and focused live-verified.**

- Maintenance creation validation accepts optional nullable `assignedToId`.
- The service validates that the assignee is a TECHNICIAN member of the same workshop before creating the record.
- The assigned technician ID is persisted and the response includes the related technician details.
- Existing update-time assignment validation remains supported.

**Verification:** Backend TypeScript build passed. After rebuilding the Docker server container, a live PATCH of an existing maintenance record and a live POST creating a new maintenance record both returned the expected technician ID and nested technician details. The first create attempt used the stale container and returned a null assignment; the rebuilt container passed both checks.

**M12 remains in progress.** Remaining operational reporting and activity/notification scope, plus M14 authorization, negative-path, IDOR and cross-workshop testing, remain outstanding.


### Milestone 12 progress update — 2026-11-21

**Operational reporting — implemented and focused live-verified.**

- Added manager-protected `GET /api/staff/workshops/:workshopId/reports/inventory-movements`, reporting movement counts and quantities by type plus recent movement details.
- Added manager-protected `GET /api/staff/workshops/:workshopId/reports/maintenance`, reporting maintenance status/cost breakdowns, overdue count, upcoming 30-day records and recent records.
- Verification: Docker server rebuild passed; backend auth-context tests passed 7/7; TypeScript build passed. Both endpoints returned HTTP 200 in live owner-authenticated Codespaces checks. Inventory report returned 2 movements (10 IN, 2 OUT); maintenance report returned 3 SCHEDULED records, 0 overdue and 3 upcoming records.

**M12 remains in progress.** Activity history and notifications remain outstanding. Broader role-boundary, negative-path, IDOR and cross-workshop testing remains deferred to M14; production readiness is not implied.


### Milestone 12 closure — 2026-11-21

M12 is closed based on the implemented operational workflows, reporting, maintenance assignment and Activity History backend, the successful backend build, 7/7 authentication-context tests and focused live API verification recorded above. This does not close the broader security-testing requirements assigned to M14. M13 — Frontend completion — is the active milestone.
