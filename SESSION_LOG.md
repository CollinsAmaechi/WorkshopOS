# WorkshopOS — Session Log

This file records development activities, implementation decisions, verification results, and outstanding work for WorkshopOS.

---

## Current Session Information

- **Project:** WorkshopOS
- **Current Development Period:** November 16–20, 2026
- **Status:** Active Development
- **Current Focus:** Milestone 8 — Backend Security Architecture
- **Development Environment:** Linux Mint, VS Code, Node.js, PostgreSQL
- **Backend:** Node.js, Express, TypeScript, Prisma
- **Database:** PostgreSQL

---

# 1. Development Timeline

## 2026-11-16 — Foundation, Authentication, Workshop and Work-Order Management

### Repository Inspection

Inspected the existing project structure and identified:

- React + TypeScript + Vite frontend.
- Node.js + Express backend.
- Prisma ORM and PostgreSQL.
- Existing TypeScript configuration.
- Existing authentication and workshop infrastructure.
- Existing engineering documentation.

### Engineering Standards

Implemented the engineering documentation framework.

Activities:

- Created `docs/ENGINEERING_CHECKLIST.md`.
- Documented 110 engineering concepts.
- Created `PROJECT_STATE.md`.
- Created `SESSION_LOG.md`.
- Created `CHANGELOG.md`.
- Established development workflow and project continuity documentation.
- Documented anti-patterns and architecture-preservation requirements.
- Established dependency management conventions.

### Code Review Process

Created:

`docs/CODE_REVIEW_PROCESS.md`

Documented five review stages:

1. Architecture review.
2. Security review.
3. Performance review.
4. Code quality review.
5. Documentation review.

Created reusable review checklists, issue classifications, and review procedures.

### Authentication Implementation

Implemented the backend authentication system.

Relevant files:

- `server/src/routes/auth.routes.ts`
- `server/src/controllers/auth.controller.ts`
- `server/src/services/auth.service.ts`
- `server/src/validations/auth.validation.ts`
- `server/src/middleware/auth.middleware.ts`
- `server/src/utils/jwt.ts`
- `server/src/config/database.ts`

Implemented functionality:

- User registration.
- User login.
- Current authenticated user retrieval.
- Logout.
- Password hashing with bcryptjs.
- JWT generation and verification.
- HTTP-only authentication cookies.
- Protected API routes.
- Zod input validation.
- Authentication error handling.

Manual verification:

- Registration returned HTTP 201.
- Login returned HTTP 200.
- Authenticated user retrieval returned HTTP 200.
- Logout returned HTTP 200.
- Access after logout returned HTTP 401.

### Workshop Management Implementation

Relevant files:

- `server/src/routes/workshop.routes.ts`
- `server/src/controllers/workshop.controller.ts`
- `server/src/services/workshop.service.ts`
- `server/src/validations/workshop.validation.ts`
- `server/src/middleware/workshop.middleware.ts`

Implemented functionality:

- Workshop creation.
- Workshop listing.
- Workshop detail retrieval.
- Workshop membership creation.
- Workshop member listing.
- Role assignment.
- Automatic owner membership creation.
- Workshop slug generation.
- Workshop-scoped access control.
- Role-based authorization.

Supported roles:

- OWNER
- MANAGER
- TECHNICIAN
- STOREKEEPER

Important implementation decision:

Workshop creation creates the workshop and its OWNER membership within the same transaction. Ownership alone is not treated as workshop membership.

### Work-Order Management Implementation

Relevant files:

- `server/src/routes/work-order.routes.ts`
- `server/src/controllers/work-order.controller.ts`
- `server/src/services/work-order.service.ts`
- `server/src/routes/work-order-assignment.routes.ts`
- `server/src/controllers/work-order-assignment.controller.ts`
- `server/src/services/work-order-assignment.service.ts`

Implemented work-order operations:

- Create work orders.
- List work orders.
- Retrieve individual work orders.
- Update work-order details.
- Update work-order status.
- Delete work orders.

Implemented assignment request operations:

- Technician assignment requests.
- Technician retrieval of personal assignment requests.
- Owner/manager retrieval of workshop assignment requests.
- Assignment approval.
- Assignment rejection.
- Automatic assignment following approval.
- Rejection of competing pending requests.

Implemented security and workflow rules:

- Workshop-scoped access control.
- Technician visibility restrictions.
- Role-based authorization.
- Atomic assignment operations.
- Status transition enforcement.
- Prevention of reopening completed or cancelled work orders.

The work-order CRUD implementation contains six routes, and the assignment request implementation contains five routes.

---

# 2. 2026-11-18 to 2026-11-19 — Task Management

## Milestone 5: Task Management Implementation

Task management was implemented using the existing `WorkOrderTask` Prisma model.

### Actual Source Files

- `server/src/routes/work-order-task.routes.ts`
- `server/src/controllers/work-order-task.controller.ts`
- `server/src/services/work-order-task.service.ts`
- `server/src/validations/work-order-task.validation.ts`

Task authorization uses the existing authentication and workshop middleware.

There is no separate `task.middleware.ts` file.

### API Endpoints

All endpoints are registered under `/api`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/workshops/:workshopId/work-orders/:workOrderId/tasks` | Create task |
| GET | `/workshops/:workshopId/work-orders/:workOrderId/tasks` | List tasks |
| GET | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Retrieve task |
| PATCH | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Update task details |
| PATCH | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId/status` | Update task status |
| DELETE | `/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId` | Delete task |

**Total: Six task endpoints.**

### Implemented Functionality

- Task creation.
- Task listing.
- Individual task retrieval.
- Task detail updates.
- Task status updates.
- Task deletion.
- Task assignment.
- Due-date support.
- Technician visibility restrictions.
- Workshop-scoped access control.
- Zod input validation.
- Status transition enforcement.

### Task Status Rules

Allowed transitions:

- OPEN → IN_PROGRESS
- OPEN → CANCELLED
- IN_PROGRESS → COMPLETED
- IN_PROGRESS → CANCELLED

Completed and cancelled tasks cannot be reopened through the implemented workflow.

### Permission Rules

| Operation | OWNER | MANAGER | TECHNICIAN | STOREKEEPER |
|---|---|---|---|---|
| View permitted tasks | Yes | Yes | Restricted | Membership-based |
| Create tasks | Yes | Yes | No | No |
| Edit task details | Yes | Yes | No | No |
| Delete tasks | Yes | Yes | No | No |
| Update task status | Yes | Yes | Own assigned tasks | No |

Technicians can view their assigned tasks and unassigned tasks under the implemented visibility rules.

Technicians can update the status of their own assigned tasks. They cannot edit task details or delete tasks.

### Manual API Verification

The following checks were performed:

- Task creation successful.
- Task listing successful.
- Technician task visibility verified.
- Technician status update from OPEN to IN_PROGRESS successful.
- Technician status update from IN_PROGRESS to COMPLETED successful.
- Attempt to reopen a completed task rejected with HTTP 409.
- Technician attempt to edit task details rejected with HTTP 403.
- Technician attempt to delete a task rejected with HTTP 403.

### Milestone 5 Status

**COMPLETED — Implementation and manual API verification.**

Outstanding engineering improvement:

- Additional service-level authorization hardening and consistency review.

Automated unit and integration test suites have not been established for this milestone. The recorded verification is manual API testing.

---

# 3. 2026-11-18 to 2026-11-19 — Inventory Management

## Milestone 6: Inventory Management Implementation

Inventory management was implemented using the existing Prisma `InventoryItem` and `StockMovement` models.

### Actual Source Files

- `server/src/routes/inventory.routes.ts`
- `server/src/controllers/inventory.controller.ts`
- `server/src/services/inventory.service.ts`
- `server/src/validations/inventory.validation.ts`

### API Endpoints

All endpoints are registered under `/api`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/workshops/:workshopId/inventory` | Create inventory item |
| GET | `/workshops/:workshopId/inventory` | List inventory |
| GET | `/workshops/:workshopId/inventory/:itemId` | Retrieve inventory item |
| PATCH | `/workshops/:workshopId/inventory/:itemId` | Update inventory item |
| DELETE | `/workshops/:workshopId/inventory/:itemId` | Delete inventory item |
| POST | `/workshops/:workshopId/inventory/:itemId/movements` | Record stock movement |
| GET | `/workshops/:workshopId/inventory/:itemId/movements` | Retrieve movement history |

**Total: Seven inventory endpoints.**

### Implemented Functionality

- Inventory item creation.
- Inventory item listing.
- Individual inventory item retrieval.
- Inventory item updates.
- Inventory deletion restrictions.
- Supplier association validation.
- Stock IN movements.
- Stock OUT movements.
- Stock ADJUST movements.
- Transactional stock updates.
- Stock movement audit history.
- Search by item name and SKU.
- Low-stock filtering.
- Zod input validation.
- Workshop-scoped access control.
- Role-based authorization.

### Inventory Permissions

| Operation | OWNER | MANAGER | TECHNICIAN | STOREKEEPER |
|---|---|---|---|---|
| View inventory | Yes | Yes | Yes | Yes |
| Create inventory | Yes | Yes | No | Yes |
| Update inventory | Yes | Yes | No | Yes |
| Record stock movements | Yes | Yes | No | Yes |
| Delete inventory | Yes | Yes | No | No |

The service layer enforces inventory write and delete permissions.

### Stock Movement Rules

**IN**
- Increases inventory quantity.
- Requires a positive quantity.

**OUT**
- Decreases inventory quantity.
- Requires a positive quantity.
- Cannot reduce stock below zero.

**ADJUST**
- Applies a signed stock correction.
- Requires a non-zero quantity.
- Requires a reason.
- Cannot reduce stock below zero.

Stock quantity updates and corresponding movement records are performed in the same database transaction.

### Manual API Verification

The following checks were performed:

1. Inventory item creation successful.
2. Inventory listing successful.
3. Inventory detail retrieval successful.
4. Inventory update successful.
5. Stock IN movement successful.
6. Stock OUT movement successful.
7. Stock ADJUST movement successful.
8. Insufficient stock OUT rejected with HTTP 409.
9. Negative stock adjustment rejected with HTTP 409.
10. Zero quantity rejected by validation.
11. Negative IN quantity rejected by validation.
12. Missing adjustment reason rejected by validation.
13. Stock movement history returned correctly.
14. Low-stock filtering returned the expected item.
15. SKU search returned the expected item.
16. Technician inventory creation rejected with HTTP 403.
17. Technician inventory update rejected with HTTP 403.
18. Technician stock movement rejected with HTTP 403.
19. Technician inventory listing allowed.
20. Technician inventory detail retrieval allowed.
21. Non-member inventory access rejected.

### Verified Inventory Example

Test inventory item:

| Field | Value |
|---|---|
| Name | Brake Pad |
| SKU | BRK-PAD-001 |
| Quantity | 12 |
| Minimum stock | 15 |
| Unit price | 2500 |
| Recorded movements | 3 |

Movement history:

| Type | Quantity | Reason |
|---|---:|---|
| ADJUST | -3 | Physical stock count correction |
| OUT | 5 | Used for customer repair |
| IN | 20 | Initial stock purchase |

The item correctly appears in low-stock results because its quantity is below its minimum stock threshold.

### Build Verification

The user reported running the backend TypeScript build without errors.

### Milestone 6 Status

**COMPLETED — Implementation and manual API verification.**

---

# 4. Project Documentation and Continuity

The following project documentation files are maintained:

- `README.md`
- `PROJECT_STATE.md`
- `SESSION_LOG.md`
- `CHANGELOG.md`
- `docs/ENGINEERING_CHECKLIST.md`
- `docs/CODE_REVIEW_PROCESS.md`
- `.claude/CLAUDE.md`
- `.claude/settings.json`

Documentation must reflect the actual source code and verified implementation.

Incorrect filenames, endpoint counts, permissions, and unsupported testing claims must not be introduced.

---

# 5. Project Progress Summary

## Completed Milestones

- [x] Milestone 1 — Project Foundation
- [x] Milestone 2 — Authentication
- [x] Milestone 3 — Workshop Management
- [x] Milestone 4 — Work-Order Management
- [x] Milestone 5 — Task Management
- [x] Milestone 6 — Inventory Management
- [x] Milestone 7 — Customer & Supplier Management

## Current Milestone

- [x] Milestone 8 — Asset Management

## Future Milestones

- [ ] Milestone 9 — Maintenance Management
- [ ] Milestone 10 — Dashboard and Reporting
- [ ] Milestone 11 — Frontend Integration
- [ ] Milestone 12 — Production Readiness

---

# 6. Milestone 7 Implementation — Customer & Supplier Management

**Status: COMPLETED — Implementation and manual API verification.**

### Implementation Files

Customer:
- `server/src/validations/customer.validation.ts`
- `server/src/services/customer.service.ts`
- `server/src/controllers/customer.controller.ts`
- `server/src/routes/customer.routes.ts`

Supplier:
- `server/src/validations/supplier.validation.ts`
- `server/src/services/supplier.service.ts`
- `server/src/controllers/supplier.controller.ts`
- `server/src/routes/supplier.routes.ts`

The existing Prisma Customer and Supplier models were reused. No new Prisma models or migrations were required.

### Implemented Functionality

Customer:
- Creation, listing, individual retrieval, updating and deletion.
- Search across name, email and phone.
- Associated work-order count.
- Workshop-scoped database operations.

Supplier:
- Creation, listing, individual retrieval, updating and deletion.
- Search across name, contact person, email and phone.
- Associated inventory information and item count.
- Workshop-scoped database operations.

### API Endpoints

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

### Authorization

- OWNER and MANAGER can create, update and delete customers and suppliers.
- All workshop members can read customer and supplier records.
- Service-level write permission checks are implemented.
- Workshop membership and tenant-scoped queries protect access to records.

### Relationship Integrity

- Customer deletion clears the optional customer reference on associated work orders before deleting the customer.
- Supplier deletion clears the optional supplier reference on associated inventory items before deleting the supplier.
- Supplier deletion was manually verified against an inventory item with existing stock movement history. The inventory item and its three stock movements remained intact, while `supplierId` became `null`.

### Manual API Verification

- [x] Customer creation.
- [x] Customer listing.
- [x] Customer search.
- [x] Individual customer retrieval.
- [x] Customer update.
- [x] Customer deletion.
- [x] Supplier creation.
- [x] Supplier listing.
- [x] Supplier search.
- [x] Individual supplier retrieval.
- [x] Supplier update.
- [x] Supplier deletion.
- [x] Supplier deletion preserves linked inventory.
- [x] Technician customer creation denied.
- [x] Technician supplier creation denied.
- [x] Technician customer and supplier reads allowed.
- [x] Outsider customer and supplier reads denied with HTTP 403.
- [x] Backend TypeScript build completed with `BUILD_EXIT_CODE=0`.

**Testing limitation:** Verification was performed manually through API requests. No automated unit or integration test suite was executed.

---

# 7. Engineering Standards

WorkshopOS development follows the 110 concepts documented in:

`docs/ENGINEERING_CHECKLIST.md`

The five-stage review process is documented in:

`docs/CODE_REVIEW_PROCESS.md`

Core requirements:

1. Preserve the existing architecture.
2. Use strict TypeScript typing.
3. Validate incoming data with Zod.
4. Enforce workshop tenant isolation.
5. Enforce backend role-based authorization.
6. Apply service-level business rules.
7. Use database transactions where atomicity is required.
8. Protect referential integrity.
9. Handle expected errors consistently.
10. Avoid unnecessary dependencies.
11. Update project documentation after milestones.
12. Do not claim automated tests unless they have actually been implemented and executed.

---

# 8. Outstanding Engineering Work

The following work remains outside the completed functionality described above:

- Additional service-level authorization hardening for task operations.
- Automated unit and integration test implementation.
- Testing standards and CI pipeline.
- Performance monitoring.
- Security monitoring.
- Frontend integration.
- Dashboard and reporting.
- Deployment and production hardening.

These items must remain separate from completed manual API verification.

---

# 9. Next Session Actions

## Immediate Action

Begin Milestone 9: Maintenance Management.

1. Inspect the existing Prisma Asset model and related workshop relationships.
2. Review existing inventory and maintenance service patterns.
3. Define asset validation and status rules.
4. Define role permissions and tenant-isolation requirements.
5. Implement the asset service, controller and routes.
6. Register routes in the existing application.
7. Verify asset CRUD, permissions and workshop isolation.
8. Run the backend TypeScript build.
9. Update `PROJECT_STATE.md`, `SESSION_LOG.md`, and `CHANGELOG.md`.

## Development Constraints

- Do not recreate the frontend.
- Do not replace working authentication or workshop middleware.
- Do not create duplicate Prisma models.
- Do not change unrelated root configuration.
- Do not introduce unnecessary dependencies.
- Follow the existing project conventions.
- Use the actual source files as the reference for implementation.

---

# 10. Session Closure Checklist

For each completed milestone:

- [ ] Implementation reviewed.
- [ ] Authorization reviewed.
- [ ] Tenant isolation verified.
- [ ] Validation verified.
- [ ] Relevant API checks completed.
- [ ] TypeScript build completed.
- [ ] `PROJECT_STATE.md` updated.
- [ ] `SESSION_LOG.md` updated.
- [ ] `CHANGELOG.md` updated.
- [ ] Git diff reviewed.
- [ ] Outstanding issues recorded.

---

# 11. Current Development State

**Completed through Milestone 9:** Project Foundation, Authentication, Workshop Management, Work-Order Management, Task Management, Inventory Management, Customer and Supplier Management, Asset Management, and Maintenance Management.

**Current target:** Milestone 10 — Dashboard and Reporting.

**Current development approach:** Continue extending the existing WorkshopOS backend while preserving its architecture, database relationships, authentication, workshop middleware, and engineering conventions.

---

## 2026-11-19 — Milestone 9: Maintenance Management

### Implementation
Implemented maintenance management using the existing Asset and MaintenanceRecord models, with a Prisma schema extension for technician assignment.

Created:
- `server/src/validations/maintenance.validation.ts`
- `server/src/services/maintenance.service.ts`
- `server/src/controllers/maintenance.controller.ts`
- `server/src/routes/maintenance.routes.ts`

Modified:
- `server/prisma/schema.prisma` — added the maintenance assignee relation and index.
- `server/src/app.ts` — registered maintenance routes.

Migration:
- `20261119115526_add_maintenance_assignee`

### Functionality
- Maintenance creation, listing, retrieval and updates.
- Maintenance scheduling and asset association.
- Technician assignment and maintenance history.
- Controlled status transitions: SCHEDULED → IN_PROGRESS → COMPLETED, or cancellation by OWNER/MANAGER.
- Automatic completion date and performer recording.
- Completed and cancelled records are immutable; no delete endpoint.

### Authorization and Business Rules
- OWNER/MANAGER can create, edit, assign and cancel maintenance.
- Assigned TECHNICIAN can progress their own maintenance records.
- Technicians cannot edit maintenance details or cancel records.
- Technician assignment requires a TECHNICIAN membership in the same workshop.
- Retired assets cannot receive new maintenance.
- All maintenance operations are scoped through the asset's workshop.
- Outsiders are denied access.

### Verification
- Backend TypeScript build completed successfully.
- Creation, listing, assignment, status progression and cancellation manually verified.
- Automatic completion metadata verified.
- Invalid assignment and retired-asset scheduling rejected.
- Technician edit/cancel restrictions and outsider access denial verified.
- Storekeeper-specific access was not manually tested because the test workshop has no STOREKEEPER membership.

Verification was performed manually through API requests. Automated unit and integration tests remain outstanding.

**Outcome:** Milestone 9 implemented and manually verified for the scenarios above.

**Next milestone:** Milestone 10 — Dashboard and Reporting.

---

## 2026-11-19 — Milestone 8: Asset Management

### Implementation
Implemented Asset Management using the existing Prisma Asset model. No schema migration was required.

Created:
- `server/src/validations/asset.validation.ts`
- `server/src/services/asset.service.ts`
- `server/src/controllers/asset.controller.ts`
- `server/src/routes/asset.routes.ts`

Modified:
- `server/src/app.ts` — registered asset routes.

### Functionality
- Asset creation, listing, retrieval and updating.
- Search by name, serial number, category and location.
- Filtering by status and category.
- Asset status management and retirement.
- Maintenance-record counts included in asset responses.

### Authorization and Business Rules
- OWNER and MANAGER can create, update and change asset status.
- Workshop members can read assets.
- Technician write operations are denied.
- Asset queries are scoped to the workshop.
- ACTIVE can transition to MAINTENANCE or RETIRED.
- MAINTENANCE can transition to ACTIVE or RETIRED.
- RETIRED is terminal; retired assets cannot be reactivated or edited.

### Verification
- Backend TypeScript build completed successfully.
- Creation, listing, retrieval and updates manually verified.
- Search and filters manually verified.
- Valid and invalid status transitions verified.
- Technician read access allowed; technician write access denied.
- Outsider access denied with HTTP 403.

Verification was performed manually through API requests. Automated unit and integration tests remain outstanding.

**Outcome:** Milestone 8 implemented and manually verified for the scenarios above.

**Next milestone:** Milestone 9 — Maintenance Management.


## 2026-11-19 — Milestone 10: Dashboard and Reporting

**Status: COMPLETED**

### Implemented

- Added `GET /api/workshops/:workshopId/dashboard`.
- Added dashboard service, controller, and routes.
- Registered dashboard routes in `server/src/app.ts`.
- Implemented role-specific dashboard responses:
  - OWNER/MANAGER: workshop-wide operational overview.
  - TECHNICIAN: assigned work orders, tasks, and maintenance.
  - STOREKEEPER: inventory summary.
- Added work-order totals, status breakdown, and overdue count.
- Added task status breakdown.
- Added inventory item count, total quantity, low-stock count, out-of-stock count, and estimated inventory value.
- Added asset and maintenance status breakdowns.
- Added overdue maintenance count.
- Added customer, supplier, and technician counts.
- Dashboard queries are scoped to the requested workshop.

### Implementation Files

- `server/src/services/dashboard.service.ts`
- `server/src/controllers/dashboard.controller.ts`
- `server/src/routes/dashboard.routes.ts`
- `server/src/app.ts`

### Verification

- [x] Backend TypeScript build completed successfully.
- [x] OWNER dashboard endpoint manually verified.
- [x] TECHNICIAN dashboard endpoint manually verified.
- [x] Technician dashboard returns assigned records only.
- [x] STOREKEEPER dashboard endpoint verification.
- [x] Outsider access and tenant-isolation verification.

### Limitations and Outstanding Work

- The current schema has no invoice or payment records, so revenue and profit reporting are not implemented.
- Inventory value is estimated from recorded quantity and unit price.
- Dashboard automated tests remain outstanding.


### Final Verification Results

- [x] OWNER dashboard response verified.
- [x] TECHNICIAN dashboard response and assigned-record filtering verified.
- [x] STOREKEEPER inventory-only dashboard response verified.
- [x] Outsider access denied with the expected workshop-membership authorization error.
- [x] Backend TypeScript build successful.

**Outcome:** Milestone 10 backend dashboard scope completed and manually verified. Automated tests remain outstanding. Revenue and profit reporting remain deferred until invoice and payment functionality is implemented.


---

# 12. 2026-11-20 — Milestone 8: Backend Security Architecture

## Implementation

Implemented the staff/customer authentication separation and API route boundaries. The implementation includes distinct JWT signing contexts and audiences, persisted account types, dedicated middleware, separate request identity contexts, canonical API namespaces, and staff-only compatibility aliases.

## Verification Results

- Prisma client generation completed.
- Database migration deployment completed successfully.
- Backend TypeScript build passed.
- Automated authentication-context suite: **7 passed, 0 failed**.
- API health endpoint confirmed database connectivity.
- Public workshop discovery returned HTTP 200.
- Unauthenticated customer and staff protected endpoints returned HTTP 401.
- Staff JWT presented to customer API returned HTTP 401.
- Customer JWT presented to canonical staff API returned HTTP 401.
- Customer JWT presented to legacy staff API returned HTTP 401.

A TypeScript test-helper typing issue was corrected by replacing implicit `this` mutation with an explicitly typed mock response object. The corrected helper compiled and the seven-test suite passed.

## Outstanding Operational Notes

- Existing staff and customer sessions must be renewed because old tokens are incompatible with the separated signing keys/audiences.
- Legacy customer-only accounts without a linked customer profile require manual account-type review.
- Production requires independent `STAFF_JWT_SECRET` and `CUSTOMER_JWT_SECRET` values, each at least 32 characters.
- Broader OWASP ZAP, IDOR, CSRF/CORS, rate-limit and cross-workshop testing remains scheduled for Milestone 14; these focused checks do not claim production readiness.

**Outcome:** Milestone 8 — Backend Security Architecture is **COMPLETED** based on successful implementation, build, automated authentication-context tests and focused live API boundary verification.

**Next milestone:** Milestone 9 — Customer Backend.


## 2026-11-20 — Milestone 9 customer backend started

- Confirmed the Codespace was synchronized with `origin/feature/customer-portal`; local Docker/Vite configuration changes remained intact.
- Added customer account profile retrieval and workshop-specific customer profile retrieval/upsert.
- Added `GET /api/customer/profile`, `GET /api/customer/workshops/:workshopId/profile`, and `PUT /api/customer/workshops/:workshopId/profile`.
- Added Zod validation for workshop customer profile input.
- Added service-level `AccountType.CUSTOMER` checks for profile operations and service-request submission.
- Existing service-request history, progress data, cancellation, public discovery and staff review routes were preserved.
- TypeScript build and live API verification are pending in the Codespace. Milestone 9 is not complete.


## 2026-11-20 — Milestone 9 customer backend verification completed

- Created a demo staff owner, workshop, customer account, workshop-specific customer profile and service requests in the live Codespace database.
- Verified customer account profile retrieval and workshop profile creation, retrieval and update.
- Verified customer service-request submission and customer request history.
- Verified staff request listing using the owner session.
- Verified customer credentials are rejected by the staff review endpoint.
- Accepted a pending request as the staff owner; the API created a linked OPEN work order in the same workflow.
- Verified the customer request history exposed ACCEPTED status and the linked work-order ID/status.
- Verified a customer can cancel a PENDING request and receives CANCELLED.
- Verified an ACCEPTED request cannot be cancelled; API returned the expected "Only pending service requests can be cancelled" response.
- Created a separate request and verified staff rejection changes its status to REJECTED.
- Ran `npm --workspace server test`: 7 authentication-context tests passed, 0 failed.
- Ran `npm --workspace server run build`: TypeScript `tsc -b` completed successfully.
- The root `npm test` script is a placeholder and is not the backend test command; use the server workspace script.
- Demo records were left in the development database; do not treat them as production data.

**Outcome:** Milestone 9 — Customer Backend is **COMPLETED** based on the implemented API, focused live workflow verification, seven passing authentication-context tests and a successful backend TypeScript build. Broader IDOR and cross-workshop security testing remains scheduled for Milestone 14.

**Next milestone:** Milestone 10 — Service-Request Approval Workflow. Core request review, acceptance/rejection and transactional work-order creation were already exercised; continue with any remaining staff workflow and assignment requirements without re-testing completed paths.


## 2026-11-20 — Milestone 10 service-request approval workflow completed

- Reviewed and completed the staff-side service-request workflow on `feature/customer-portal`.
- Added staff request detail retrieval scoped to the workshop and request ID, returning customer contact/profile details, preferred technician, and linked work-order status/assignment details.
- Updated staff request listing to show newest requests first.
- Registered `GET /api/staff/workshops/:workshopId/service-requests/:requestId` behind staff authentication, workshop membership and MANAGER permission checks.
- Existing review workflow supports ACCEPTED/REJECTED decisions and optional technician assignment during approval; accepted requests create their linked work order transactionally.
- Synchronized the remote implementation into the Codespace using rebase while preserving the local Docker configuration commit.
- Backend TypeScript build completed without errors.
- Rebuilt/recreated the Docker server container so the running API loaded the updated route.
- Live GET endpoint verification succeeded: returned the expected accepted service request, customer details, and linked OPEN work order.
- The demo work order currently has no assigned technician; the endpoint correctly reports `assignedToId: null`.

**Outcome:** Milestone 10 — Service-Request Approval Workflow is **COMPLETED** for the implemented backend scope. The staff detail endpoint and build are verified; the core approval/rejection and transactional work-order creation paths were exercised during Milestone 9. Broader automated workflow, IDOR and cross-workshop security coverage remains for Milestone 14.

**Next milestone:** Milestone 11 — Supply and Inventory Workflow.


# 13. 2026-11-20 — Milestone 11: Supply and Inventory Workflow

## Implementation

Completed the M11 backend workflow on `feature/customer-portal`:
- Added supply-request Zod validation, service, controller and route modules.
- Added technician request creation for work orders assigned to the requesting technician.
- Added workshop-scoped request listing and detail retrieval.
- Added OWNER/MANAGER approval and rejection, with approved quantity and inventory association checks.
- Added STOREKEEPER/OWNER/MANAGER issuance of approved requests.
- Issuance transactionally decrements inventory, changes the request to ISSUED, and creates a linked OUT stock movement.
- Registered canonical staff routes under `/api/staff`, retaining the existing compatibility mount.

## Build and Live Verification

- Backend TypeScript build completed successfully.
- Restarted the Docker Compose services; server, client and PostgreSQL containers were running, with PostgreSQL healthy.
- Re-authenticated the M9 demo owner and M11 demo technician after temporary cookie files were lost.
- Created work order `0757466d-e4b7-474e-b941-b18cbdec4a97`, assigned to M11 Demo Technician.
- Technician submitted supply request `d61c9269-380c-49ef-a084-610ae801d07a` for 2 units of Demo Engine Oil.
- Owner approved 2 units.
- Owner issued the approved quantity successfully.
- Final API response confirmed request status ISSUED, quantityIssued 2, inventory quantity 8, and linked OUT stock movement `8f4d7a7c-d571-4460-bfc4-dd8392415481` for quantity 2.
- Inventory quantity before issuance was 10; after issuance it was 8.

**Outcome:** Milestone 11 — Supply and Inventory Workflow is **IMPLEMENTED AND FOCUSED LIVE WORKFLOW VERIFIED**. The backend build and end-to-end happy path passed. Comprehensive negative-path, role-boundary, concurrency and cross-workshop security tests remain scheduled for Milestone 14; production readiness is not implied.

**Next milestone:** Milestone 12 — Complete Workshop Operations.

## 2026-11-20 — Milestone 12 technician-performance report

- Added `getTechnicianPerformance` aggregation in `server/src/services/dashboard.service.ts`.
- Added controller and manager-protected route: `GET /api/staff/workshops/:workshopId/reports/technician-performance`.
- Report includes per-technician work-order totals, overdue and completed counts, completion rate, status breakdowns, task totals/statuses and maintenance totals/statuses.
- Backend TypeScript build passed.
- Rebuilt/restarted the Docker server successfully in Codespaces.
- Live owner login succeeded and the report endpoint returned HTTP/API success. The demo technician report showed 2 OPEN work orders, 0 overdue, 0 completed, 0% completion rate, 0 tasks and 0 maintenance records.
- Scope verified: successful owner-authenticated report retrieval. Manager-specific and unauthorized-role boundary checks, broader aggregation edge cases and M14 security testing remain outstanding.
- Next: continue M12 by inspecting existing asset/maintenance/reporting functionality and implement only the missing operational pieces.


## 2026-11-20 — M12 maintenance assignment

### Changes
- Added optional nullable `assignedToId` to maintenance creation validation.
- Updated `createMaintenance` to validate same-workshop TECHNICIAN membership and persist the assignment.
- Preserved existing update-time assignee validation and maintenance relation response.

### Verification
- Pulled latest `feature/customer-portal` changes and ran `npm --workspace server run build`; TypeScript build passed.
- Rebuilt the Docker API container using `docker compose up -d --build server`.
- Updated an existing maintenance record with the demo technician; response included the expected `assignedToId` and nested `assignedTo`.
- Created a new maintenance record with the same technician; response included the expected `assignedToId` and nested `assignedTo`.
- Initial creation against the stale container returned a null assignment. Rebuilding the container resolved the issue; both live checks passed afterward.

### Current position
- M12 technician-performance report: implemented and focused live-verified.
- M12 maintenance assignment on creation and update: implemented and focused live-verified.
- M12 remains in progress; remaining reporting and activity/notification scope is not yet complete.
- Broader authorization, negative-path, IDOR and cross-workshop testing remains scheduled for M14.


## 2026-11-21 — M12 operational reports verification

- Pulled `feature/customer-portal`; branch was up to date.
- Rebuilt the Docker server image and restarted the API container successfully.
- Ran the backend automated test suite: 7 passed, 0 failed.
- Ran the backend TypeScript build (`tsc -b`): passed.
- Authenticated as the demo workshop owner and verified `GET /api/staff/workshops/:workshopId/reports/inventory-movements`: HTTP 200; 2 movements returned, comprising 10 units IN and 2 units OUT.
- Verified `GET /api/staff/workshops/:workshopId/reports/maintenance`: HTTP 200; 3 SCHEDULED records, 0 overdue, 0 recorded cost and 3 upcoming records returned. Assigned technician relationships were included for assigned records.
- Remaining M12 work: activity history and notifications.
- Manual security/negative-path/IDOR/cross-workshop testing remains deferred to M14 and is not marked complete.

## 2026-11-21 — M12 Activity History consolidated verification

- Completed live API verification of Activity History integrations across the backend operational modules.
- Work orders: verified create, update, status change and delete audit events with the authenticated owner as actor.
- Inventory: verified item create/update/delete and IN/OUT/ADJUST stock movement audit events.
- Assets: verified create, update and status-change events.
- Suppliers and customers: verified create, update and delete events.
- Maintenance: verified create, update and status-change events.
- Work-order tasks: verified create, update, status-change and delete events.
- Supply requests: verified create, reject, approve and issue events. The issue operation generated a linked OUT stock movement of 2 units; Demo Engine Oil inventory decreased from 8 to 6. Both request events and stock-movement event were present in Activity History with correct actor attribution.
- Created a dedicated M12 technician account, invited it to the workshop, and verified invitation acceptance/membership creation.
- Created an unassigned work order; technician submitted an assignment request; owner approval assigned the technician. Activity History returned CREATED, REQUESTED, APPROVED and ASSIGNED events with the expected actors.
- Created a dedicated M12 customer account. Verified service-request creation and customer cancellation, then created a second request and verified owner acceptance with transactional OPEN work-order creation.
- Consolidated Activity History verification returned nine matching records for the assignment and customer workflows; all expected event types were present and actor attribution was correct.
- Backend TypeScript build (tsc -b) passed after the consolidated workflow.
- M12 verification was focused manual live API testing; broader OWASP ZAP, IDOR, cross-account, cross-workshop and other security/negative-path testing remains assigned to M14.
- M13 remains the entire frontend implementation and must not start before M12 is closed.


## 2026-11-21 — M12 closed; M13 frontend completion started

### M12 closure
- Closed Milestone 12 after completing and focused live-verifying technician-performance reporting, inventory-movement and maintenance reports, maintenance assignment, and persistent Activity History integrations.
- Consolidated Activity History checks covered work orders, inventory and stock movements, assets, suppliers, customers, maintenance, work-order tasks, supply requests, technician invitations/membership, technician assignment and customer service requests.
- Verified actor attribution and the expected event types; the consolidated assignment/customer query returned all nine expected records.
- Backend authentication-context tests passed 7/7 and the backend TypeScript build passed after the consolidated workflow.
- Broader OWASP ZAP, IDOR, cross-account, cross-workshop, concurrency and authorization/negative-path testing remains assigned to M14; M12 focused verification is not production sign-off.
- Notification delivery is deferred as a separate enhancement and is not claimed as part of the completed Activity History implementation.

### M13 start
- M13 — Frontend Completion — is now the active milestone.
- Scope: owner, manager, technician and storekeeper dashboards; customer portal and service-request tracking; responsive layouts; loading, empty, success and error states; and correct integration with staff/customer API boundaries.
- M13 must remain open until the complete frontend passes consolidated runtime and integration validation.
