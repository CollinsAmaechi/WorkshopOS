# WorkshopOS autonomous execution status

**Working branch:** `feature/production-readiness-customer-portal`  
**Draft pull request:** [#17](https://github.com/CollinsAmaechi/WorkshopOS/pull/16)  
**Base branch:** `main`  
**Production branch:** `main` (not modified)  
**Status:** In progress; owner review and production release are still pending.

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

## Work completed in this branch

- [x] Created an isolated working branch from `main`.
- [x] Added a CUSTOMER/STAFF account discriminator and a forward-only Prisma migration.
- [x] Added separate staff/customer JWT audiences and customer session cookie; staff verifier rejects customer tokens.
- [x] Preserved legacy staff JWT compatibility during the audience transition.
- [x] Restricted staff login/current-user lookup to STAFF accounts and explicitly create STAFF accounts.
- [x] Added customer registration, login, session retrieval, logout, public workshop discovery, customer-owned service request listing/submission/cancellation.
- [x] Added OWNER/MANAGER-only service request review; accepted requests create a work order transactionally.
- [x] Added a separate responsive customer interface at `/customer`.
- [x] Added staff Service Requests navigation and review interface.
- [x] Added JWT-context tests and database-backed customer workflow tests.
- [x] Added customer portal API/deployment documentation.
- [ ] Verify CI on the latest PR head and resolve all failures.
- [x] Add customer email verification, resend throttling, password recovery, and session invalidation on password reset.
- [ ] Configure a verified Resend sender and secrets in the deployment environment.
- [ ] Add customer/technician workflow notifications.
- [ ] Complete browser E2E and non-production security scan.

## Workstreams still in progress

### Backend security and data integrity
- [ ] Audit all route authentication boundaries and service-level authorization.
- [ ] Verify workshop ownership of every related record before writes.
- [x] Review work-order/task status transitions and protect completed operational history from destructive deletion.
- [ ] Continue auditing remaining module deletion and transactional rules.
- [ ] Review validation, rate limiting, cookie attributes, CORS, proxy trust, and error responses.
- [ ] Add regression tests for every confirmed defect.

### Frontend quality
- [ ] Verify every navigation item maps to a real module.
- [ ] Review loading, empty, error, success, and destructive-action states.
- [ ] Review mobile/tablet layouts and keyboard accessibility.
- [ ] Remove inert controls and misleading placeholder actions.
- [ ] Keep the existing WorkshopOS visual system and avoid unrelated redesign.

### Reliability and release readiness
- [ ] Review database migration safety and rollback implications.
- [ ] Review API liveness/readiness behavior and Pages proxy behavior.
- [ ] Review logs, rate-limit storage, monitoring, backup/restore, and operational runbook.
- [ ] Run CI on the exact working-branch head after each meaningful implementation batch.
- [ ] Run an authorized non-production security scan; document findings and remediation.
- [ ] Prepare a final PR with a clear change summary, verification evidence, and owner-review checklist.

## Explicitly not done

No production deployment, production database mutation, secret rotation, DNS change, PR merge, or live customer-data operation has been performed as part of this work.
