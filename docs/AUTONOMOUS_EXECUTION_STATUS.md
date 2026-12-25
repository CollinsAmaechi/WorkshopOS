# WorkshopOS autonomous execution status

**Working branch:** `feature/production-readiness-customer-portal-stacked`  
**Draft pull request:** [#17](https://github.com/CollinsAmaechi/WorkshopOS/pull/17)  
**Current base:** `engineering/workshopos-portal-base` (temporary branch mirroring PR #15)  
**Landing-site PR:** [#15](https://github.com/CollinsAmaechi/WorkshopOS/pull/15), untouched  
**Production branch:** `main`, untouched  
**Status:** Implementation in progress; external configuration, scan execution, final audit, and owner approval remain release gates.

## Protected boundaries

- No changes to production `main`.
- No merge or retarget decision for PR #15 or PR #17.
- No production deployment, production database mutation, DNS change, or secret change.
- Security scanning is restricted to a non-production Cloudflare Pages preview host.

## Release requirement status

| Requirement | Implementation status | Remaining release action |
| --- | --- | --- |
| Resend configuration | Email service already supports Resend; customer decision and work-order status notifications have now been added. | Owner must configure `RESEND_API_KEY`, verified `EMAIL_FROM`, and preferably `EMAIL_OTP_SECRET` in the non-production environment first, then verify delivery. |
| Customer workflow notifications | Implemented for service-request acceptance/rejection and work-order status transitions. Email failures are logged and do not roll back operational writes. | Validate actual Resend delivery and content with a verified test recipient. |
| Browser end-to-end tests | Added Playwright coverage for customer registration, email verification UI, service-request submission, and login error handling. CI now installs Chromium and runs the suite. | Await CI execution and fix any failures. Backend database integration tests remain complementary evidence. |
| Non-production security scan | Added an OWASP ZAP baseline workflow that runs automatically for PR #17 against its branch-specific Pages preview; manual dispatch is also supported. It requires HTTPS and a `.pages.dev` host and blocks the known production Pages hosts. | Run it against the branch-specific PR preview URL and review the report. |
| Shared rate limiting | Replaced the process-local Map with an atomic PostgreSQL-backed fixed-window limiter. Added `RateLimitBucket` migration and unique namespaces for auth, code, and service-request limits. It fails closed if shared storage is unavailable. | Validate migration and behavior in CI; apply migration only through an approved release deployment. |
| Remaining module audit | Fixed work-order assignee validation and closed-record edit protection; supplier deletion now refuses to detach supplier history from linked inventory. | Continue module-by-module review of authorization, workshop scoping, destructive history, state transitions, transaction boundaries, validation, and UI actions. |

## Recent code changes

- Customer service-request acceptance and rejection now trigger customer email notifications after the state change commits.
- Work-order status transitions now notify the linked customer after the database update.
- Email delivery is best-effort: provider failures do not reverse accepted requests or work-order status changes.
- Rate limits are shared across API replicas through PostgreSQL rather than process memory.
- Added Playwright browser tests and wired them into CI.
- Added a guarded manual OWASP ZAP baseline workflow for non-production Pages previews.
- Supplier records with linked inventory can no longer be deleted until those inventory items are reassigned.
- Inventory items referenced by supply-request history are protected from deletion.
- Completed/cancelled work orders cannot be edited, and updated assignees must be eligible members of the same workshop.

## Verification still required

- Green CI on the latest PR #17 head, including Prisma migration deploy, backend build/tests, frontend lint/build, and Playwright browser E2E.
- Review the OWASP ZAP report from a non-production preview.
- Confirm the rate-limit migration deploys cleanly on a clean PostgreSQL database.
- Continue the remaining application-module audit and add regression coverage for confirmed defects.
- Verify Resend delivery using non-production secrets and a verified sender.

## Release sequence and owner boundary

1. Keep PR #17 as a draft while implementation and verification continue.
2. PR #15 remains separate and untouched. After the owner merges PR #15, retarget PR #17 to `main` and rerun CI.
3. Configure provider secrets only in the appropriate deployment environment; never commit them.
4. Apply migrations and deploy only after explicit owner approval.
5. Complete production smoke checks and record the release SHA after approval.

No merge, production deployment, production database mutation, DNS change, or secret configuration has been performed by this work.
