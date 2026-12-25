# WorkshopOS — Project State

**Last Updated:** December 25, 2026
**Project Version:** 1.8.0
**Project Status:** Active Development
**Current Focus:** Customer portal release, mobile-first UX audit, and operational hardening

---

## Current Release Status — December 25, 2026

- Landing-site and application-navigation changes are merged to `main` (PR #15, squash commit `454c149`). The public landing site is static and does not require PostgreSQL.
- Customer portal, email workflows, shared rate limiting, operational safeguards, security headers, and browser E2E coverage are merged to `main` (PR #17, squash commit `e35670f`).
- The merged release passed GitHub Actions build, lint, backend tests, Prisma migration validation, Playwright browser workflows, and the OWASP ZAP baseline on its PR preview.
- WorkshopOS continues to use its existing PostgreSQL database. No database is required for the landing site, and no additional database was created.
- Resend delivery is not yet live-verified. Configure `RESEND_API_KEY`, verified `EMAIL_FROM`, and a dedicated `EMAIL_OTP_SECRET` directly in the Render API environment before enabling customer email flows.
- Mobile breakpoints exist across the landing site and application. A full device-width usability audit remains part of the next UX milestone; do not describe the application as fully mobile-optimized until that audit is complete.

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

## 7. Future Development Roadmap

The roadmap below records completed milestones and features still under development.

### Next Development Milestone: Milestone 10 — DASHBOARD AND REPORTING

### Milestone 8: ASSET MANAGEMENT — COMPLETED

- Asset registration.
- Asset listing and retrieval.
- Asset updates.
- Asset status management.
- Asset retirement.
- Workshop-scoped asset ownership.
- Role-based permissions.
- Asset search by name, serial number, category and location.
- Filtering by status and category.
- Controlled status transitions, including terminal retirement.
- OWNER/MANAGER write permissions; workshop-member read access.
- Workshop tenant isolation.
- Backend build and focused manual API verification completed.

### Milestone 9: MAINTENANCE MANAGEMENT — COMPLETED

- Maintenance record creation, listing and retrieval.
- Maintenance scheduling and history.
- Maintenance status tracking and controlled transitions.
- Technician assignment restricted to technicians in the same workshop.
- Asset-maintenance relationship validation.
- Retired assets cannot receive new maintenance records.
- Completed and cancelled records cannot be edited or reopened.
- Completion automatically records the completion date and performing user.
- OWNER/MANAGER can create, edit, assign and cancel maintenance.
- Assigned TECHNICIAN can update maintenance status; technicians cannot cancel or edit maintenance details.
- STOREKEEPER and other workshop members have read-only access.
- Maintenance queries and status updates enforce workshop tenant isolation.
- No delete operation; maintenance history is preserved.
- Added `assignedToId` and the `MaintenanceAssignee` relation to the Prisma schema.
- Applied migration `20261119115526_add_maintenance_assignee`.
- Backend TypeScript build and focused manual API verification completed.

**Implementation files**

- `server/src/validations/maintenance.validation.ts`
- `server/src/services/maintenance.service.ts`
- `server/src/controllers/maintenance.controller.ts`
- `server/src/routes/maintenance.routes.ts`

**API routes**

- `POST /api/workshops/:workshopId/maintenance`
- `GET /api/workshops/:workshopId/maintenance`
- `GET /api/workshops/:workshopId/maintenance/:maintenanceId`
- `PATCH /api/workshops/:workshopId/maintenance/:maintenanceId`
- `PATCH /api/workshops/:workshopId/maintenance/:maintenanceId/status`

**Verification**

- [x] Create and retrieve maintenance records.
- [x] Assign maintenance to a workshop technician.
- [x] Verify technician listing is restricted to assigned records.
- [x] Verify technician status progression from SCHEDULED to IN_PROGRESS to COMPLETED.
- [x] Verify automatic completion date and performer recording.
- [x] Verify completed maintenance cannot be reopened or edited.
- [x] Verify technician cancellation and detail-edit restrictions.
- [x] Verify manager cancellation and terminal cancellation behavior.
- [x] Verify retired assets cannot receive maintenance.
- [x] Verify invalid technician assignment is rejected.
- [x] Verify outsider tenant isolation.
- [x] Run backend TypeScript build successfully.

**Verification note:** Workflows were checked manually through API requests. Automated unit and integration tests remain outstanding. Storekeeper-specific access was not manually tested because no STOREKEEPER membership was available in the test workshop.

### Milestone 10: COMPLETED — DASHBOARD AND REPORTING

**Implemented**

- Added `GET /api/workshops/:workshopId/dashboard`.
- Added role-specific dashboard responses.
- OWNER/MANAGER: workshop-wide operational statistics.
- TECHNICIAN: assigned work-order, task, and maintenance status counts.
- STOREKEEPER: inventory summary.
- Work-order status breakdown and overdue work-order count.
- Task status breakdown.
- Inventory item count, total quantity, low-stock count, out-of-stock count, and estimated inventory value.
- Asset status breakdown.
- Maintenance status breakdown and overdue maintenance count.
- Customer, supplier, and technician counts.
- Workshop-scoped dashboard queries using the authenticated membership.

**Implementation files**

- `server/src/services/dashboard.service.ts`
- `server/src/controllers/dashboard.controller.ts`
- `server/src/routes/dashboard.routes.ts`
- `server/src/app.ts` — dashboard route registration.

**API route**

- `GET /api/workshops/:workshopId/dashboard`

**Verification completed**

- [x] Backend TypeScript build.
- [x] OWNER dashboard response.
- [x] TECHNICIAN dashboard response and assigned-record filtering.
- [x] STOREKEEPER dashboard response.
- [x] Outsider tenant-isolation check.

**Reporting limitation:** The current database does not contain invoice or payment records. Revenue and profit reporting are therefore outside the implemented dashboard scope until financial modules exist. Inventory value is an estimate based on recorded quantity and unit price.

**Verification note:** API checks are manual. Automated dashboard tests remain outstanding.

### Milestone 11: FRONTEND INTEGRATION

- Authentication interface.
- Workshop selection and management.
- Dashboard.
- Work-order interface.
- Task management interface.
- Inventory interface.
- Customer and supplier interfaces.
- Asset and maintenance interfaces.
- Role-based frontend navigation.

### Milestone 12: PRODUCTION READINESS

- Automated testing.
- Security review.
- Performance review.
- Logging and monitoring.
- API documentation.
- Deployment configuration.
- Backup and recovery procedures.
- Production environment hardening.

### Future Enhancements

- AI-powered workshop assistant.
- Predictive maintenance.
- Inventory forecasting.
- Advanced analytics.
- Notifications and reminders.
- Mobile-friendly operational interface.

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

This section supersedes the older milestone status recorded above. It reflects the repository state reviewed on December 25, 2026.

| Component | Current status |
|---|---|
| Project foundation and API | Implemented |
| Staff authentication and workshop RBAC | Implemented |
| Staff work-order, task, inventory, customer, supplier, asset, maintenance, team, assignment and reporting modules | Implemented |
| Staff frontend integration | Implemented in current mainline |
| CI: backend build, database tests, frontend lint and build | Implemented |
| Customer account context and service-request workflow | Implemented on draft PR #17; not merged |
| Customer email verification and password recovery | Implemented on draft PR #17; provider configuration pending |
| Customer workflow notifications | Pending |
| Browser end-to-end coverage | Pending |
| Non-production security scan | Pending |
| Production release readiness | Pending owner review and remaining controls |

**Verification evidence:** GitHub Actions run 51800289866 passed backend build, PostgreSQL-backed tests, frontend lint and frontend build on the stacked customer-portal branch. A further CI run is required for the latest query-bound changes. Cloudflare Pages reported successful previews for both the app and landing projects on the stacked branch.

The live production branch has not been changed by this customer-portal work. The customer portal is not approved for public production registration until a verified Resend sender and secrets are configured, workflow notifications are completed, and owner review is complete.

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

**Begin Milestone 11: Frontend Integration.**

Complete the remaining STOREKEEPER and outsider dashboard checks, then reconcile the project documentation.

After dashboard verification, continue with frontend integration planning while preserving the existing backend architecture.

Reuse the existing Prisma model where possible. Introduce a migration only if a concrete schema change is required.