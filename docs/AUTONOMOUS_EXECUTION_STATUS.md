# WorkshopOS release and execution status

**Updated:** December 25, 2026  
**Production branch:** `main`  
**Landing-site PR:** [#15 — merged](https://github.com/CollinsAmaechi/WorkshopOS/pull/15)  
**Customer portal PR:** [#17 — merged](https://github.com/CollinsAmaechi/WorkshopOS/pull/17)

## Merged release

| Area | Status |
| --- | --- |
| Static marketing site and app navigation | Merged; no database required for the landing site |
| Customer/staff authentication separation | Merged |
| Customer registration, email verification and password recovery | Merged; provider configuration still required |
| Customer workshop discovery and service requests | Merged |
| Owner/manager request review and work-order creation | Merged |
| Customer workflow email notifications | Implemented; live Resend delivery not yet verified |
| Shared PostgreSQL rate limiting | Merged with forward-only Prisma migration |
| Work-order/task concurrency and history safeguards | Merged |
| Cloudflare Pages security headers | Merged |
| Playwright customer-portal workflows | Passed in CI |
| OWASP ZAP baseline on PR preview | Passed in CI |
| Main-branch CI after merge | Passed |

## Deployment architecture

- The marketing landing site is static HTML, CSS, and JavaScript. Deploy it through Cloudflare Pages from GitHub; it does not need PostgreSQL.
- The React application uses the existing Render API and the existing PostgreSQL database.
- Do not create a second database for the landing site or for a duplicate frontend.
- Do not point a staging API at the production database for experimental migrations or test data.
- The current Render API environment has not been changed by this release work.

## Required Render configuration

Enter values directly in the Render dashboard; never send secrets in chat or commit them:

- `RESEND_API_KEY`: Resend API key.
- `EMAIL_FROM`: sender address on a verified Resend domain.
- `EMAIL_OTP_SECRET`: dedicated random secret of at least 32 characters.

Customer registration and password recovery return HTTP 503 until the provider key and verified sender are configured. After configuration, verify actual delivery to a controlled test inbox.

Before the API deploy applies the new Prisma migration to the existing database:
1. Confirm a current PostgreSQL backup or point-in-time recovery is available.
2. Confirm Render has the required production environment variables.
3. Deploy the merged API version.
4. Verify `/api/health/live` and `/api/health/ready`.
5. Smoke-test staff login, customer registration/verification, service requests, owner review, work-order status changes, and email delivery.

## Next milestone: mobile-first UX and remaining module audit

1. Review the landing site and every application workflow at narrow phone widths (320–390px), common Android widths, and tablet widths.
2. Fix horizontal overflow, clipped dialogs, cramped forms/tables, touch targets, sidebar navigation, and mobile keyboard/viewport behavior.
3. Add mobile Playwright coverage for sign-in, registration, customer portal, request submission, and staff request review.
4. Complete the remaining authorization, workshop isolation, validation, transaction, state-transition, and destructive-history audit.
5. Re-audit the older PR #1/#2 branches before porting any unique features. Do not merge their old branches blindly; they contain legacy implementation and local test-cookie dump files.

## Guardrails

- No additional database is planned.
- Do not use the production database for staging experiments.
- Keep secrets in Render environment settings.
- Keep the landing site independent from API/database availability.
- Preserve the current working app and prefer incremental, test-backed changes.
