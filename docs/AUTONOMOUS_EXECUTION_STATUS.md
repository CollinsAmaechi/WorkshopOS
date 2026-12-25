# WorkshopOS autonomous execution status

**Working branch:** `feature/production-readiness-customer-portal`  
**Base branch:** `main`  
**Production branch:** `main` (not modified)  
**Status:** In progress

## Operating boundaries

- Implement changes on the working branch only.
- Do not merge pull requests, alter production configuration, or trigger production deployment without owner approval.
- Do not reuse a divergent feature branch wholesale.
- Treat CI and focused automated tests as required evidence; do not mark work complete from code inspection alone.
- Do not claim live readiness until provider configuration and post-deployment smoke checks have been completed.

## Verified baseline

The current mainline release contains the staff-facing React modules for work orders, inventory, customers, suppliers, assets, maintenance, team, assignments, and reports. The backend includes PostgreSQL/Prisma, workshop-scoped resources, staff authentication, health endpoints, and security/integration test coverage.

The CI workflow runs PostgreSQL-backed backend tests, backend TypeScript build, frontend lint, and frontend production build. A successful CI run was observed for the mainline release commit inspected during this audit.

The project documentation is stale: `PROJECT_STATE.md` still describes frontend integration and automated tests as pending, although the current mainline contains the staff modules and CI workflow. Documentation must be reconciled against the actual code and test evidence.

## Workstreams

### 1. Repository and architecture audit
- [x] Create an isolated working branch from `main`.
- [x] Inspect the current staff application, API entry point, package scripts, schema, CI workflow, and production runbook.
- [x] Identify that the old customer-portal branch is heavily divergent from current `main`; do not merge it wholesale.
- [ ] Review each staff module for missing API wiring, permission mismatches, error states, and responsive behavior.
- [ ] Reconcile project state, roadmap, changelog, and production documentation.

### 2. Customer experience
- [ ] Design a separate customer authentication context and cookie/JWT audience.
- [ ] Implement customer registration, email verification, login, logout, and password recovery without weakening staff authentication.
- [ ] Implement public workshop discovery and customer profiles.
- [ ] Implement service request submission, status tracking, and cancellation.
- [ ] Implement staff-side service request review and atomic work-order creation.
- [ ] Add customer-portal frontend routes and responsive screens.
- [ ] Add tenant-isolation and cross-authentication-context tests.

### 3. Backend security and data integrity
- [ ] Audit all route authentication boundaries and service-level authorization.
- [ ] Verify workshop ownership of every related record before writes.
- [ ] Review status transitions, deletion rules, audit history, and transactional operations.
- [ ] Review validation, rate limiting, cookie attributes, CORS, proxy trust, and error responses.
- [ ] Add regression tests for every confirmed defect.

### 4. Frontend quality
- [ ] Verify every navigation item maps to a real module.
- [ ] Review loading, empty, error, success, and destructive-action states.
- [ ] Review mobile/tablet layouts and keyboard accessibility.
- [ ] Remove inert controls and misleading placeholder actions.
- [ ] Keep the existing WorkshopOS visual system and avoid unrelated redesign.

### 5. Reliability and release readiness
- [ ] Review database migration safety and rollback implications.
- [ ] Review API liveness/readiness behavior and Pages proxy behavior.
- [ ] Review logs, rate-limit storage, monitoring, backup/restore, and operational runbook.
- [ ] Run CI on the exact working-branch head after each meaningful implementation batch.
- [ ] Run an authorized non-production security scan; document findings and remediation.
- [ ] Prepare a final PR with a clear change summary, verification evidence, and owner-review checklist.

## Explicitly not done

No production deployment, database mutation, secret rotation, DNS change, PR merge, or live customer-data operation has been performed as part of this work.
