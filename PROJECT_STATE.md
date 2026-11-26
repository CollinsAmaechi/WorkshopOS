# WorkshopOS — Project State

**Last Updated:** November 21, 2026
**Project Version:** 1.13.0-dev
**Project Status:** Active Development
**Current Focus:** Milestone 13 — Frontend Completion

**Milestone 9 progress:** COMPLETED — customer account and workshop profile APIs, service-request submission/history/cancellation, customer-visible work-order tracking, and staff review endpoints are implemented. Live API checks passed for profile operations, request creation/listing, staff-only review authorization, approval with transactional work-order creation, customer visibility, pending cancellation, rejection, and cancellation rejection after acceptance. Backend authentication-context tests passed (7/7) and `tsc -b` completed successfully. This is focused verification, not production sign-off.

---

> **Authoritative roadmap:** See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) for the current 15-milestone plan, architecture decision and development rules. That roadmap supersedes the older milestone sequence and next-step references retained in this project-state snapshot. Milestone 8 — Backend Security Architecture is completed and focused verification passed; production readiness is not implied.

## 1. Project Overview

WorkshopOS is a multi-tenant workshop management platform designed to help automotive and general repair workshops manage their daily operations.

The platform provides workshop owners and staff with tools to manage work orders, technicians, inventory, customers, suppliers, and workshop resources.

### Core Objectives

- Provide a centralized workshop management system.
- Support multiple workshops with isolated data.
- Implement role-based access control.
- Manage work orders and technician assignments.
- Track inventory and stock movements.
- Manage customers and suppliers.
- Maintain reliable operational records and audit history.
- Provide a foundation for future reporting, analytics, and AI-assisted operations.

---

## 2. Technology Stack

### Frontend

- React 19
- TypeScript
- Vite

### Backend

- Node.js
- Express.js
- TypeScript
- Prisma ORM 6
- PostgreSQL
- Zod validation
- JWT authentication
- bcryptjs password hashing

### Development Environment

- Linux Mint
- VS Code
- Node.js 22
- npm
- PostgreSQL 16

### Architecture

WorkshopOS uses a frontend/backend architecture:

- `client/` — React frontend.
- `server/` — Express backend.
- `server/prisma/` — Prisma schema and database configuration.
- `docs/` — Engineering documentation.
- `PROJECT_STATE.md` — Current implementation status.
- `SESSION_LOG.md` — Development session history.
- `CHANGELOG.md` — Version and implementation history.

The existing project architecture must be preserved. New features should extend the existing implementation rather than recreate working components.

---

## 3. User Roles and Permissions

WorkshopOS currently supports four workshop membership roles.

| Role | Responsibilities |
|---|---|
| OWNER | Full workshop administration and management |
| MANAGER | Workshop operations and staff management |
| TECHNICIAN | Assigned work orders, tasks, and operational activities |
| STOREKEEPER | Inventory and stock management |

### Permission Principles

- Every workshop-owned resource must be scoped to its `workshopId`.
- A user must belong to a workshop before accessing its protected resources.
- Authorization must be checked on protected operations.
- Sensitive business rules must also be enforced in service functions.
- Frontend restrictions must never replace backend authorization.
- Users must not access records belonging to another workshop.

---

## 4. Implementation Progress

### Milestone 1: COMPLETED — PROJECT FOUNDATION

Implemented:

- Repository and project structure.
- React frontend scaffold.
- Express backend scaffold.
- TypeScript configuration.
- PostgreSQL database setup.
- Prisma ORM integration.
- Root workspace configuration.

### Milestone 2: COMPLETED — AUTHENTICATION

Implemented authentication functionality.

**Main files:**

- `server/src/routes/auth.routes.ts`
- `server/src/controllers/auth.controller.ts`
- `server/src/services/auth.service.ts`
- `server/src/validations/auth.validation.ts`
- `server/src/middleware/auth.middleware.ts`
- `server/src/utils/jwt.ts`
- `server/src/config/database.ts`

**Implemented functionality:**

- User registration.
- User login.
- Current authenticated user retrieval.
- Logout.
- Password hashing with bcryptjs.
- JWT generation and verification.
- HTTP-only authentication cookies.
- Protected API routes.
- Zod input validation.

**Manual verification:**

- Registration successful.
- Login successful.
- Authenticated user retrieval successful.
- Logout successful.
- Access after logout correctly rejected.

### Milestone 3: COMPLETED — WORKSHOP MANAGEMENT

Implemented workshop creation and membership management.

**Main files:**

- `server/src/routes/workshop.routes.ts`
- `server/src/controllers/workshop.controller.ts`
- `server/src/services/workshop.service.ts`
- `server/src/validations/workshop.validation.ts`
- `server/src/middleware/workshop.middleware.ts`

**Implemented functionality:**

- Workshop creation.
- Workshop listing.
- Workshop detail retrieval.
- Workshop membership creation.
- Workshop member listing.
- Automatic owner membership creation.
- Role assignment.
- Workshop-scoped access control.
- Membership verification.
- Role-based authorization.
- Workshop slug generation.

**Important security decision:**

Creating a workshop also creates its OWNER membership record in the same database transaction. Ownership alone is not treated as a substitute for workshop membership.

### Milestone 4: COMPLETED — WORK ORDER MANAGEMENT

Implemented work-order management and technician assignment workflows.

**Main files:**

- `server/src/routes/work-order.routes.ts`
- `server/src/controllers/work-order.controller.ts`
- `server/src/services/work-order.service.ts`
- `server/src/routes/work-order-assignment.routes.ts`
- `server/src/controllers/work-order-assignment.controller.ts`
- `server/src/services/work-order-assignment.service.ts`

**Implemented functionality:**

- Work-order creation.
- Work-order listing.
- Work-order detail retrieval.
- Work-order updates.
- Work-order status updates.
- Work-order deletion.
- Technician assignment requests.
- Owner/manager approval and rejection.
- Automatic assignment after approval.
- Technician visibility restrictions.
- Status transition enforcement.
- Workshop-scoped access control.

**Work-order status transitions:**

- OPEN → IN_PROGRESS
- OPEN → CANCELLED
- IN_PROGRESS → COMPLETED
- IN_PROGRESS → CANCELLED

Completed and cancelled work orders cannot be reopened through the implemented status workflow.

**Manual verification:**

- Work-order creation and retrieval.
- Technician visibility restrictions.
- Assignment request submission.
- Owner/manager approval.
- Technician status updates.
- Reopening completed work orders correctly rejected.

### Milestone 5: COMPLETED — TASK MANAGEMENT

Implemented task management under individual work orders.

**Actual source files:**

- `server/src/routes/work-order-task.routes.ts`
- `server/src/controllers/work-order-task.controller.ts`
- `server/src/services/work-order-task.service.ts`
- `server/src/validations/work-order-task.validation.ts`

Task authorization uses the existing authentication and workshop middleware. There is no separate `task.middleware.ts` file.

**Implemented API endpoints:**

All endpoints are nested under `/api`.

| Method | Endpoint | Function |
|---|---|---|
| POST | `/workshops/:workshopId/work-orders/:workOrderId/tasks` | Create task |
| GET | `/workshops/:workshopId/work-orders/:workOrderId/tasks` | List tasks |
| GET | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Retrieve task |
| PATCH | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Update task details |
| PATCH | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId/status` | Update task status |
| DELETE | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Delete task |

**Implemented functionality:**

- Task creation.
- Task listing.
- Individual task retrieval.
- Task detail updates.
- Task status updates.
- Task deletion.
- Technician visibility restrictions.
- Task assignment.
- Due-date support.
- Workshop-scoped access control.
- Zod input validation.
- Status transition enforcement.

**Task status transitions:**

- OPEN → IN_PROGRESS
- OPEN → CANCELLED
- IN_PROGRESS → COMPLETED
- IN_PROGRESS → CANCELLED

Completed and cancelled tasks cannot be reopened through the implemented status workflow.

**Permissions:**

| Operation | OWNER | MANAGER | TECHNICIAN | STOREKEEPER |
|---|---|---|---|---|
| View permitted tasks | Yes | Yes | Restricted | Membership-based |
| Create tasks | Yes | Yes | No | No |
| Edit task details | Yes | Yes | No | No |
| Delete tasks | Yes | Yes | No | No |
| Update task status | Yes | Yes | Own assigned tasks | No |

Technicians can see tasks assigned to them and unassigned tasks, subject to the implemented workshop access rules. They can update the status of their own assigned tasks but cannot edit or delete task details.

**Manual verification completed:**

- Task creation.
- Task listing.
- Technician task visibility.
- Technician status updates.
- Completion workflow.
- Reopening completed tasks rejected.
- Technician detail editing rejected.
- Technician deletion rejected.

**Outstanding improvement:**

- Additional service-level authorization hardening and consistency review.

Automated unit and integration test coverage has not been established as part of this milestone. Verification performed so far has been manual API testing.

### Milestone 6: COMPLETED — INVENTORY MANAGEMENT

Implemented workshop inventory and stock movement management.

**Actual source files:**

- `server/src/routes/inventory.routes.ts`
- `server/src/controllers/inventory.controller.ts`
- `server/src/services/inventory.service.ts`
- `server/src/validations/inventory.validation.ts`

**Implemented functionality:**

- Inventory item creation.
- Inventory item listing.
- Individual inventory item retrieval.
- Inventory item updates.
- Inventory item deletion restrictions.
- Supplier association validation.
- Stock IN movements.
- Stock OUT movements.
- Stock ADJUST movements.
- Transactional stock updates.
- Stock movement audit history.
- Stock search.
- Low-stock filtering.
- Prevention of negative inventory quantities.
- Workshop-scoped access control.
- Zod validation.
- Service-level permission checks.

**Inventory API endpoints:**

| Method | Endpoint | Function |
|---|---|---|
| POST | `/workshops/:workshopId/inventory` | Create inventory item |
| GET | `/workshops/:workshopId/inventory` | List inventory |
| GET | `/workshops/:workshopId/inventory/:itemId` | Retrieve inventory item |
| PATCH | `/workshops/:workshopId/inventory/:itemId` | Update inventory item |
| DELETE | `/workshops/:workshopId/inventory/:itemId` | Delete inventory item |
| POST | `/workshops/:workshopId/inventory/:itemId/movements` | Record stock movement |
| GET | `/workshops/:workshopId/inventory/:itemId/movements` | Retrieve stock movement history |

**Permissions:**

| Operation | OWNER | MANAGER | TECHNICIAN | STOREKEEPER |
|---|---|---|---|---|
| View inventory | Yes | Yes | Yes | Yes |
| Create inventory items | Yes | Yes | No | Yes |
| Update inventory details | Yes | Yes | No | Yes |
| Record stock movements | Yes | Yes | No | Yes |
| Delete inventory items | Yes | Yes | No | No |

Inventory items cannot be deleted when they have a non-zero quantity or existing stock movement history.

**Stock movement rules:**

- IN increases inventory quantity.
- OUT decreases inventory quantity.
- ADJUST applies a signed stock correction.
- IN and OUT quantities must be positive.
- Stock adjustments require a reason.
- Zero-quantity movements are rejected.
- Stock cannot become negative.
- Stock quantity updates and movement records are committed in the same database transaction.

**Manual verification completed:**

- Inventory item creation.
- Inventory listing and detail retrieval.
- Inventory updates.
- Stock IN.
- Stock OUT.
- Stock ADJUST.
- Insufficient-stock rejection.
- Negative stock prevention.
- Invalid movement validation.
- Mandatory adjustment reason.
- Stock movement audit history.
- Low-stock filtering.
- SKU search.
- Technician write restrictions.
- Technician read access.
- Non-member access rejection.

**Verified inventory example:**

- Item: Brake Pad
- SKU: BRK-PAD-001
- Current quantity: 12
- Minimum stock: 15
- Unit price: 2,500
- Recorded stock movements: 3

The item correctly appears in low-stock results because its quantity is below its minimum stock threshold.

**Build status:**

The user reported running the backend TypeScript build without errors.

---

## 5. Current Database Models

The existing Prisma schema includes:

- User
- Workshop
- WorkshopMembership
- Customer
- Supplier
- WorkOrder
- WorkOrderTask
- WorkOrderAssignmentRequest
- InventoryItem
- StockMovement
- Asset
- MaintenanceRecord

### Customer Model

The existing Customer model contains:

- `id`
- `workshopId`
- `name`
- `email`
- `phone`
- `address`
- `workOrders`
- `createdAt`
- `updatedAt`

Customers belong to a workshop and can have multiple associated work orders.

### Supplier Model

The existing Supplier model contains:

- `id`
- `workshopId`
- `name`
- `contactPerson`
- `email`
- `phone`
- `address`
- `inventoryItems`
- `createdAt`
- `updatedAt`

Suppliers belong to a workshop and can be associated with multiple inventory items.

These models already exist in Prisma. Customer and Supplier API modules are implemented, including validation, services, controllers, routes, search, and workshop-scoped authorization.

---

## 6. Completed and Next Development Milestone

### Milestone 7: COMPLETED — CUSTOMER & SUPPLIER MANAGEMENT

**Objective:** Implement customer and supplier management using the existing Prisma models.

#### Customer Management

- [x] Create customers.
- [x] List workshop customers.
- [x] Retrieve individual customers.
- [x] Update customer details.
- [x] Delete customers.
- [x] Search customers by name, email and phone.
- [x] Include associated work-order counts.
- [x] Enforce workshop tenant isolation.
- [x] Enforce OWNER/MANAGER write permissions.
- [x] Implement Zod validation.
- [x] Implement consistent error handling.

#### Supplier Management

- [x] Create suppliers.
- [x] List workshop suppliers.
- [x] Retrieve individual suppliers.
- [x] Update supplier details.
- [x] Delete suppliers.
- [x] Search suppliers by name, contact person, email and phone.
- [x] Include associated inventory information and counts.
- [x] Enforce workshop tenant isolation.
- [x] Enforce OWNER/MANAGER write permissions.
- [x] Implement Zod validation.
- [x] Implement consistent error handling.

#### Relationship and Data Integrity

- [x] Validate referenced suppliers against the current workshop.
- [x] Preserve referential integrity when deleting customers.
- [x] Preserve referential integrity when deleting suppliers.
- [x] Clear optional customer references on linked work orders when a customer is deleted.
- [x] Clear optional supplier references on linked inventory items when a supplier is deleted.
- [x] Keep all customer and supplier operations workshop-scoped.

#### Verification

- [x] Verify customer creation, listing, search, retrieval, update and deletion.
- [x] Verify supplier creation, listing, search, retrieval, update and deletion.
- [x] Verify supplier deletion preserves linked inventory records and stock movement history.
- [x] Verify technician write restrictions.
- [x] Verify technician read access.
- [x] Verify outsider tenant isolation.
- [x] Run backend TypeScript build successfully.

**Implementation files**

- `server/src/validations/customer.validation.ts`
- `server/src/validations/supplier.validation.ts`
- `server/src/services/customer.service.ts`
- `server/src/services/supplier.service.ts`
- `server/src/controllers/customer.controller.ts`
- `server/src/controllers/supplier.controller.ts`
- `server/src/routes/customer.routes.ts`
- `server/src/routes/supplier.routes.ts`

**API routes**

Customer:
- `POST /api/workshops/:workshopId/customers`
- `GET /api/workshops/:workshopId/customers`
- `GET /api/workshops/:workshopId/customers/:customerId`
- `PATCH /api/workshops/:workshopId/customers/:customerId`
- `DELETE /api/workshops/:workshopId/customers/:customerId`

Supplier:
- `POST /api/workshops/:workshopId/suppliers`
- `GET /api/workshops/:workshopId/suppliers`
- `GET /api/workshops/:workshopId/suppliers/:supplierId`
- `PATCH /api/workshops/:workshopId/suppliers/:supplierId`
- `DELETE /api/workshops/:workshopId/suppliers/:supplierId`

**Permissions**

- OWNER and MANAGER: customer and supplier creation, updates and deletion.
- All workshop members: customer and supplier read access.
- Users outside the workshop: denied access.

**Verification note:** These workflows were checked manually through API requests. Automated unit and integration tests have not yet been implemented.

---

## 7. Current Roadmap Position

The authoritative development sequence is maintained in DEVELOPMENT_ROADMAP.md.

- **Milestones 1–7:** Implemented or established to varying degrees, as qualified in the roadmap.
- **Milestone 8:** COMPLETED — Backend Security Architecture; build, seven automated auth-context tests, API boundary checks and three cross-token rejection checks passed.
- **Milestones 9–15:** Remaining planned work.

The earlier milestone descriptions in this document are retained as implementation history. Where their sequencing or status labels conflict with DEVELOPMENT_ROADMAP.md, the authoritative roadmap takes precedence.

### Milestone 8 — Backend Security Architecture (Completed)

Implemented on branch `feature/customer-portal`:

- Added explicit staff, customer and public route boundaries:
  - `/api/staff/*`
  - `/api/customer/*`
  - `/api/public/*`
- Added separate staff and customer JWT audiences, issuers and signing keys.
- Added persisted `User.accountType` (`STAFF` or `CUSTOMER`) and a migration that defaults existing users to STAFF while safely classifying linked customer-only profiles.
- Production startup requires explicit `STAFF_JWT_SECRET` and `CUSTOMER_JWT_SECRET`, each at least 32 characters.
- Development/test can derive distinct keys from `JWT_SECRET` for compatibility with the existing local environment.
- Added dedicated `authenticateStaff` and `authenticateCustomer` middleware.
- Staff registration/login accepts STAFF accounts only; customer registration/login accepts CUSTOMER accounts only.
- Added separate `req.staff` and `req.customer` request identities. Existing staff controllers retain the legacy staff-only `req.user` contract.
- Customer controllers now use only `req.customer`.
- Existing staff route URLs remain temporarily available as compatibility aliases; those aliases still require staff authentication and workshop authorization.
- Existing customer auth path remains available as a compatibility alias.
- Added automated JWT and middleware context-isolation tests in `server/src/security/auth-context.test.ts`.

**Verification completed (November 20, 2026):**
- Prisma client generation and database migration deployment completed successfully.
- Backend TypeScript build passed.
- Automated authentication-context test suite passed: 7 tests, 0 failures.
- API health endpoint returned success with database connected.
- Public workshop discovery returned HTTP 200.
- Unauthenticated customer and staff endpoints returned HTTP 401.
- Staff JWT presented to customer API returned HTTP 401.
- Customer JWT presented to canonical staff API returned HTTP 401.
- Customer JWT presented to legacy staff API returned HTTP 401.

**Remaining operational notes:** Existing staff and customer sessions must be renewed because legacy JWTs are not accepted under the separated signing/audience configuration. Existing customer-only accounts with linked customer profiles and no staff membership/ownership are classified by the migration; legacy customer accounts without a linked customer profile require manual account-type review. Production must use independent `STAFF_JWT_SECRET` and `CUSTOMER_JWT_SECRET` values, each at least 32 characters. These focused checks do not replace the broader OWASP ZAP, IDOR, CSRF/CORS, rate-limit and cross-workshop security assessment scheduled for Milestone 14.

---

## 8. Engineering Standards

WorkshopOS follows the engineering principles documented in:

`docs/ENGINEERING_CHECKLIST.md`

The existing engineering checklist contains 110 engineering concepts covering:

- Architecture and design.
- Networking and API engineering.
- Performance and scalability.
- Database engineering.
- Reliability and fault tolerance.
- Security engineering.
- Observability and monitoring.
- Production readiness.
- Engineering judgment.
- Code quality and testing.
- Infrastructure and DevOps.
- Advanced engineering.
- Business and operations.

### Mandatory Development Principles

1. Preserve the existing architecture.
2. Use strict TypeScript typing.
3. Validate external input with Zod.
4. Enforce tenant isolation on every workshop-owned resource.
5. Enforce authorization on the backend.
6. Use Prisma transactions for operations requiring atomicity.
7. Prevent unauthorized cross-workshop relationships.
8. Handle expected errors consistently.
9. Avoid unnecessary dependencies.
10. Update project documentation after completing each milestone.

### Security Requirements

- Passwords must be hashed.
- Authentication tokens must not be exposed in API responses.
- Authentication cookies must remain HTTP-only.
- Workshop membership must be checked before protected access.
- Role permissions must be enforced on protected operations.
- Service functions must protect critical business rules.
- Database queries must be scoped to the relevant workshop.
- Secrets must remain in environment variables and must never be committed.

---

## 9. Current Project Status Summary

| Component | Status |
|---|---|
| Project foundation | COMPLETED |
| Authentication | COMPLETED |
| Workshop management | COMPLETED |
| Work-order management | COMPLETED |
| Task management | COMPLETED |
| Inventory management | COMPLETED |
| Customer management | COMPLETED |
| Supplier management | COMPLETED |
| Asset management | COMPLETED |
| Maintenance management | COMPLETED |
| Dashboard and reporting | COMPLETED |
| Frontend integration | PENDING |
| Automated testing | PENDING |
| Production deployment | PENDING |

**Current backend progress:** Milestones 1–9 are implemented and manually verified to the extent described in this document. Milestone 10 — Dashboard and Reporting is completed.

---

## 10. Development Workflow

For every new milestone:

1. Inspect existing source files and database models.
2. Confirm the intended implementation scope.
3. Define validation and authorization rules.
4. Implement the service layer.
5. Implement controllers.
6. Implement routes.
7. Register routes in the existing application.
8. Verify tenant isolation and permissions.
9. Perform focused API checks.
10. Run the relevant TypeScript build.
11. Review the implementation for security and data integrity.
12. Update `PROJECT_STATE.md`, `SESSION_LOG.md`, and `CHANGELOG.md`.

Do not recreate existing modules or modify unrelated working functionality.

---

## 11. Documentation References

| File | Purpose |
|---|---|
| `README.md` | Project overview and setup |
| `PROJECT_STATE.md` | Current development status |
| `SESSION_LOG.md` | Development history and session notes |
| `CHANGELOG.md` | Version history and implementation changes |
| `docs/ENGINEERING_CHECKLIST.md` | Engineering standards |
| `.claude/CLAUDE.md` | Claude Code project instructions |
| `.claude/settings.json` | Claude Code configuration |

All future development should follow the existing project instructions and documentation conventions.

---

## 12. Immediate Next Action

**Begin Milestone 9 — Customer Backend.**

1. Inspect existing customer Prisma models and account/profile relationships.
2. Audit customer profile creation and management services.
3. Complete customer profile retrieval and updates with ownership enforcement.
4. Complete service-request history, detail and repair-progress tracking.
5. Verify preferred technician selection and cancellation rules.
6. Add focused automated and API tests without weakening the Milestone 8 authentication boundaries.

Production must be configured with independent `STAFF_JWT_SECRET` and `CUSTOMER_JWT_SECRET` values.


## Current Status — 2026-11-20

**Milestone 9 — Customer Backend: COMPLETED**

Verified in the live Codespace:
- Customer account registration/login and customer-only authentication context.
- Account profile retrieval and workshop-specific profile create/update/retrieval.
- Service-request creation and customer request history.
- Customer cannot call staff review endpoints using a customer session.
- Staff owner can list, accept and reject customer requests.
- Acceptance creates a linked OPEN work order transactionally.
- Customer history exposes the accepted request and linked work-order status.
- Customer can cancel a PENDING request.
- Cancellation of an ACCEPTED request is rejected with the expected conflict message.
- Backend automated authentication-context suite: 7 passed, 0 failed.
- Backend TypeScript build: `tsc -b` passed.

**Known verification boundary:** The current automated suite covers authentication-context isolation. Broader customer IDOR/cross-account and cross-workshop integration coverage remains part of Milestone 14 security QA.

**Milestone 10 — Service-Request Approval Workflow: COMPLETED (2026-11-20).** Staff request listing and detail retrieval, customer/request review data, approval/rejection, preferred-technician handling, technician assignment during approval, transactional work-order creation, and customer-facing work-order tracking are implemented. Backend build passed. The new staff detail endpoint was verified live and returned customer details plus the linked OPEN work order. The approval/rejection and transactional creation paths were also exercised during Milestone 9 verification. Broader automated workflow and security coverage remains scheduled for Milestone 14.

**Next milestone:** Milestone 11 — Supply and Inventory Workflow.


## Current Status Update — 2026-11-20

Milestones 9 and 10 are completed. M10's staff service-request detail endpoint was verified live after rebuilding the Docker server container. The backend TypeScript build completed without errors. Existing local Docker configuration changes were committed and preserved during branch rebase. Continue with Milestone 11 — Supply and Inventory Workflow. Production readiness is not implied.

## Current Status Update — 2026-11-20

**Milestone 11 — Supply and Inventory Workflow: IMPLEMENTED AND FOCUSED LIVE WORKFLOW VERIFIED**

Implemented backend components:
- Zod validation for supply-request creation and review.
- Supply-request service, controller and staff routes.
- Technician supply-request creation for work orders assigned to that technician.
- Workshop-scoped request listing and detail retrieval.
- OWNER/MANAGER approval or rejection, including approved-quantity and inventory-item validation.
- STOREKEEPER/OWNER/MANAGER stock issuance for approved requests.
- Transactional inventory decrement, request status update and linked OUT stock movement.
- Route registration under the canonical staff API boundary.

**Live Codespace verification (2026-11-20):**
- Backend TypeScript build completed successfully before live workflow verification.
- Owner and technician login succeeded.
- Created work order `0757466d-e4b7-474e-b941-b18cbdec4a97`, assigned to the M11 demo technician.
- Technician created supply request `d61c9269-380c-49ef-a084-610ae801d07a` for 2 units of Demo Engine Oil.
- Owner approved the request for 2 units.
- Owner issued the approved quantity successfully.
- Request transitioned PENDING → APPROVED → ISSUED.
- Inventory quantity decreased from 10 to 8.
- API response confirmed a linked OUT stock movement for quantity 2.

**Verification boundary:** The end-to-end happy path and backend build are verified. Comprehensive negative-path, role-boundary, concurrency, IDOR and cross-workshop testing remains part of Milestone 14. This is not production sign-off.

**Next milestone:** Milestone 12 — Complete Workshop Operations.

### Milestone 12 progress update — Technician performance report (2026-11-20)

**Implemented and live-verified:** `GET /api/staff/workshops/:workshopId/reports/technician-performance`.

- Returns workshop technician identity and aggregated work-order, overdue, completion-rate, task and maintenance statistics.
- Protected by authentication, workshop existence, workshop membership and MANAGER permission middleware.
- Backend TypeScript build passed; Docker server image rebuilt and restarted successfully.
- Live Codespace request authenticated as the demo owner and returned the technician report successfully. The demo technician had 2 OPEN work orders, 0 overdue, 0 completed, 0% completion rate, 0 tasks and 0 maintenance records.
- This verifies the focused report endpoint only. Remaining M12 operational reporting, activity/notifications and broader M14 security testing are outstanding.

**Current focus:** Continue Milestone 12 without duplicating existing task, asset or maintenance functionality.


### Milestone 12 progress update — 2026-11-20

**Maintenance assignment on creation and update — implemented and focused live-verified.**

- Extended `createMaintenanceSchema` to accept optional nullable `assignedToId`.
- Maintenance creation now validates that the assignee is a TECHNICIAN membership in the same workshop and persists `assignedToId`.
- Existing maintenance update assignment validation remains in place.
- Assignment responses include the related technician identity through the existing `maintenanceInclude`.

**Verification:**
- Backend TypeScript build passed after pulling the implementation.
- Docker server was rebuilt with `docker compose up -d --build server`.
- Live update of an existing maintenance record returned the expected technician ID and nested technician details.
- Live creation of a new maintenance record returned the expected technician ID and nested technician details.
- The initial create attempt against the stale running container returned a null assignment; rebuilding the container resolved the discrepancy. The rebuilt server passed the create and update checks.

**M12 remains in progress.** Technician-performance reporting and maintenance assignment are implemented with focused verification. Remaining operational reporting and activity/notification scope, plus M14 security and negative-path testing, are outstanding.


## Milestone 12 update — operational reports verified (2026-11-21)

The following manager-protected report endpoints are implemented and focused live-verified:

- `GET /api/staff/workshops/:workshopId/reports/inventory-movements` — total movement count, IN/OUT/ADJUST breakdowns with quantities, and latest 20 movements including item and creator details.
- `GET /api/staff/workshops/:workshopId/reports/maintenance` — total records, status/cost breakdowns, overdue count, upcoming 30-day schedule, and latest records including asset, assignee and performer details.

**Live verification (2026-11-21):** Owner login succeeded. Both report endpoints returned HTTP 200. Inventory report returned 2 movements (10 IN, 2 OUT). Maintenance report returned 3 SCHEDULED records, 0 overdue, 0 recorded cost and 3 upcoming records; assigned technician details were returned for assigned records.

**Build verification (2026-11-21):** Docker server image rebuilt; automated authentication-context tests passed 7/7; backend TypeScript build (`tsc -b`) passed.

**M12 remains in progress.** Activity history and notifications remain to be implemented. Broader authorization, negative-path, IDOR and cross-workshop security testing remains deferred to M14; the focused checks above do not constitute production sign-off.

## Milestone 12 — Activity History backend verification (2026-11-21)

**Implementation and live verification completed for the backend Activity History scope.**

- Added persistent activity logging and paginated workshop activity retrieval.
- Integrated transactional audit events across work orders, inventory and stock movements, assets, customers, suppliers, supply requests, maintenance, work-order assignment, work-order tasks, workshop membership/invitations and customer service requests.
- Verified create/update/delete/status-change events where applicable, including actor attribution.
- Verified supply-request creation, rejection, approval and issuance. Issuance created a linked OUT stock movement and atomically reduced Demo Engine Oil from 8 to 6 units.
- Verified technician invitation and membership, technician assignment request and owner approval, customer registration, service-request creation/cancellation, and service-request acceptance with transactional work-order creation.
- Consolidated live Activity History query returned all nine expected records for the assignment/customer workflow, with no missing expected event types and correct staff/customer actors.
- Additional focused module checks verified Activity History records and actor attribution for work orders, inventory, assets, suppliers, customers, maintenance and work-order tasks.
- Final backend TypeScript build (tsc -b) passed.

**Verification boundary:** This is focused live API verification plus a successful backend build. It is not a substitute for the broader OWASP ZAP, IDOR, cross-account, cross-workshop, concurrency and role-boundary security testing assigned to M14.

**Roadmap sequence remains unchanged:** M12 — Activity History backend; M13 — complete frontend implementation; M14 — OWASP ZAP security testing; M15 — deployment. Do not begin M13 until the M12 changes and documentation are committed and synchronized.


## Current milestone position — 2026-11-21

**Milestone 12 — Complete Workshop Operations: COMPLETED.** The backend operational scope, technician-performance and operational reports, maintenance assignment, and persistent Activity History were implemented and focused live-verified. The consolidated Activity History checks covered the relevant operational modules and staff/customer actor attribution. Backend TypeScript compilation passed and the authentication-context suite passed 7/7.

The focused M12 verification does not replace M14 security testing. OWASP ZAP, IDOR, cross-account, cross-workshop, concurrency and broader authorization/negative-path testing remain outstanding.

**Milestone 13 — Frontend Completion: IN PROGRESS.** This milestone covers the owner, manager, technician and storekeeper dashboards, customer portal and service-request tracking, responsive layouts, consistent UI states, and integration with the correct staff/customer API boundaries. Do not mark M13 complete until the full frontend has been implemented and consolidated runtime/integration validation has passed.

**Deferred enhancement:** Notification delivery is not claimed as implemented by the M12 Activity History work and remains a separate future enhancement.
