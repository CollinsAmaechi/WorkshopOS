# Production Deployment and Operations Runbook

This runbook covers the current deployment shape: the Express API on Render, PostgreSQL as the production database, and the React/Vite client on Cloudflare Pages.

## 1. API service (Render)

Use the repository root as the service root.

| Setting | Value |
| --- | --- |
| Build command | pnpm install --frozen-lockfile && pnpm --filter server run prisma:generate && pnpm --filter server run build |
| Start command | pnpm --filter server run start |
| Health check path | /api/health/ready |
| Runtime | Node.js 22.12 or newer |

Configure these Render environment variables:

| Variable | Production value |
| --- | --- |
| NODE_ENV | production |
| DATABASE_URL | Render PostgreSQL connection string; use the private/internal URL when API and database share a region |
| JWT_SECRET | Random secret of at least 32 characters; never reuse development or test secrets |
| CLIENT_URL | Exact public Cloudflare Pages origin, without a trailing slash |
| TRUST_PROXY | 1 when deployed behind the single trusted Render proxy; verify actual proxy topology before changing |
| AUTH_RATE_LIMIT_WINDOW_MS | 900000 unless policy requires another window |
| AUTH_RATE_LIMIT_MAX | 20 unless policy requires another limit |
| CODE_RATE_LIMIT_MAX | 10 unless policy requires another limit |
| RESEND_API_KEY | Resend API key for customer verification and password recovery |
| EMAIL_FROM | Sender address on a domain verified with Resend |
| EMAIL_OTP_SECRET | Dedicated random secret of at least 32 characters for HMAC hashing of verification and reset codes; if unset, JWT_SECRET is used |

Do not commit production values, .env files, database URLs, JWT secrets, email-provider keys, OTP secrets, or cookies. Customer registration and password recovery return HTTP 503 until RESEND_API_KEY and EMAIL_FROM are configured.

The server start script runs Prisma migrate deploy before starting the API. Keep production schema changes in committed Prisma migrations. Do not use Prisma db push against production.

## 2. Client (Cloudflare Pages)

- Framework preset: Vite.
- Root directory: client.
- Build command: pnpm install --frozen-lockfile && pnpm run build.
- Build output directory: dist.
- The repository includes a Pages Function at client/functions/api/[[path]].ts. It proxies same-origin /api requests to the Render API and forwards the authentication cookie in both directions.
- In Cloudflare Pages > Settings > Variables and Secrets, configure API_ORIGIN to the exact Render API origin, for example https://your-service.onrender.com (no trailing slash). Set it for both Production and Preview environments as appropriate.
- Leave VITE_API_BASE_URL unset when using this proxy. The browser calls the Pages origin, so the existing httpOnly, Secure, SameSite=Strict cookie remains first-party to the frontend domain.
- Set the API's CLIENT_URL to the exact Pages origin. The proxy preserves the browser Origin header and the API continues to use credentialed CORS.

Do not use the Render API URL as a client secret; it is public runtime configuration. Keep JWT_SECRET and DATABASE_URL exclusively in the API environment. Do not change authentication cookies to SameSite=None as a workaround for cross-domain hosting; use the same-origin proxy.

## 3. Health checks

- GET /api/health/live checks that the API process is responding. It does not depend on PostgreSQL.
- GET /api/health/ready checks database connectivity and returns HTTP 503 if PostgreSQL is unavailable.
- GET /api/health remains available as a backwards-compatible readiness check.

Use /api/health/ready for Render's deployment health check. Use /api/health/live for process liveness monitoring.

## 4. Release sequence

1. Confirm the release commit on `main` and require green CI on that exact SHA.
2. Require PostgreSQL-backed backend tests, migration validation, backend TypeScript build, frontend lint/build, Playwright browser E2E, and the guarded OWASP ZAP preview scan.
3. Take a PostgreSQL backup or confirm the provider's latest automated backup and point-in-time recovery window.
4. Review the Prisma migration diff. Confirm migrations are additive/backwards-compatible where possible and do not drop data unexpectedly.
5. Deploy the API. The start command applies committed migrations before listening.
6. Verify /api/health/live and /api/health/ready.
7. Deploy the Cloudflare Pages client and verify staff sign-in, customer registration and email verification, customer password recovery, workshop switching, service requests, work orders, inventory, assignment requests, and reports.
8. Monitor API logs, database connectivity, failed requests, and client errors after deployment.
9. Record the deployed commit SHA and migration state in release notes.

## 5. Rollback and recovery

- Client rollback: restore the last known-good Cloudflare Pages deployment.
- API rollback: redeploy the last known-good API commit only if its code remains compatible with the current database schema.
- Database rollback: do not assume Prisma migrations can be reversed automatically. Restore from a verified backup or apply a reviewed forward-fix migration.
- If readiness fails but liveness succeeds, investigate the Render-to-PostgreSQL connection, credentials, region, database availability, and connection limits before restarting repeatedly.
- If the API is healthy but the client receives CORS errors, compare the exact browser origin with the API's CLIENT_URL value.

## 6. Operational controls

- Keep secrets in Render/Cloudflare environment settings, not repository files.
- Restrict production database access to the API and authorized operators.
- Retain automated database backups and periodically verify restore procedures.
- Authentication, verification-code, and customer service-request limits use the shared PostgreSQL `RateLimitBucket` table. The `20261225143000_add_shared_rate_limits` migration must be applied before deploying the matching API code. The limiter fails closed with HTTP 503 if its shared store is unavailable; monitor these responses and expired-row cleanup.
- Monitor Render service sleep/availability settings. A sleeping service can add cold-start latency to the first request.
- Keep dependency updates and security review in the normal release process.

## 7. Pre-release checklist

- [ ] CI is green on the exact release commit.
- [ ] Production environment variables are configured and secrets are unique.
- [ ] Database backup is available and restore path is understood.
- [ ] Prisma migrations have been reviewed.
- [ ] API liveness and readiness checks return HTTP 200.
- [ ] Client production build points to the production API.
- [ ] Credentialed CORS works from the exact Pages origin.
- [ ] Staff login/logout, customer registration/email verification/password recovery, role permissions, and workshop isolation have been smoke-tested.
- [ ] Customer service requests can be submitted, cancelled while pending, reviewed by an owner/manager, and converted into linked work orders.
- [ ] Verify Resend delivery for registration, password recovery, request acceptance/rejection, and work-order status changes using a verified sender.
- [ ] Run the customer portal Playwright browser suite on the exact release commit.
- [ ] Run the guarded OWASP ZAP baseline workflow against a branch-specific Cloudflare Pages preview URL, not either production Pages hostname.
- [ ] Confirm the shared rate-limit migration is present in the deployed database before enabling the new API limiter.
- [ ] Work-order lifecycle, stock movements, asset maintenance, task assignment, technician assignment requests, and CSV export have been smoke-tested.
- [ ] Release SHA and rollback target are recorded.


## 8. Release approval boundary

The customer-portal and production-hardening change set is merged. Merging code does not configure Render or Cloudflare automatically; complete the provider environment configuration, backup confirmation, migration deployment, and live smoke tests separately before announcing production readiness.
