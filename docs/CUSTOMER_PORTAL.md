# Customer portal

The customer portal is served by the existing React application at `/customer`. Staff continue to use the default application route.

## Authentication boundary

| Context | Cookie | JWT audience | Login endpoint |
|---|---|---|---|
| Staff | `accessToken` | `workshopos-staff` | `POST /api/auth/login` |
| Customer | `customerAccessToken` | `workshopos-customer` | `POST /api/customer/auth/login` |

Both cookies are HTTP-only, use `SameSite=Strict`, and are marked Secure in production. Customer JWTs are rejected by staff token verification and staff JWTs are rejected by customer token verification. Legacy staff JWTs without an audience remain accepted by the staff verifier during the transition; customer tokens must always carry the customer audience.

Staff account registration and login are restricted to `STAFF` accounts. Customer registration creates `CUSTOMER` accounts. The database migration adds `User.accountType` with a `STAFF` default so existing users remain staff.

## Customer endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/customer/auth/register` | Create a customer account |
| POST | `/api/customer/auth/login` | Start customer session (verified email required) |
| POST | `/api/customer/auth/verify-email` | Verify a 6-digit email code and start session |
| POST | `/api/customer/auth/resend-verification` | Resend verification code |
| POST | `/api/customer/auth/request-password-reset` | Request a reset code |
| POST | `/api/customer/auth/reset-password` | Complete password reset |
| GET | `/api/customer/auth/me` | Retrieve current customer |
| POST | `/api/customer/auth/logout` | Clear customer session |
| GET | `/api/public/workshops` | Discover workshops |
| POST | `/api/customer/workshops/:workshopId/service-requests` | Submit service request |
| GET | `/api/customer/service-requests` | List requests belonging to signed-in customer |
| POST | `/api/customer/service-requests/:requestId/cancel` | Cancel a pending request |

Customer request listing is scoped by the authenticated customer user ID. Cancellation is an atomic update restricted to PENDING requests. Submission is limited to 10 requests per source IP in a 15-minute window. The current limiter is process-local; use a shared store before horizontally scaling the API.

## Staff review endpoints

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/workshops/:workshopId/service-requests` | OWNER or MANAGER |
| PATCH | `/api/workshops/:workshopId/service-requests/:requestId/review` | OWNER or MANAGER |

Review body:

```json
{ "decision": "ACCEPTED" }
```

or

```json
{ "decision": "REJECTED" }
```

Acceptance validates any selected technician against the same workshop and uses a database transaction to change the request status and create the linked work order. Rejected and cancelled requests do not create work orders.

## Deployment requirements and current limitations

- Apply the committed Prisma migration `20261225140000_add_customer_account_type` through the normal migration deployment process. Do not use `prisma db push` against production.
- Keep the customer portal on the same app origin as the API proxy so its HTTP-only cookie remains first-party.
- New customer accounts must verify their email using a 6-digit, HMAC-hashed code with a 10-minute expiry, resend cooldown and attempt limit. Existing accounts are marked verified by the migration to preserve access.
- Password recovery uses a separate short-lived, HMAC-hashed code with a resend cooldown and attempt limit. Completing a reset increments the customer session version, invalidating existing customer sessions.
- Configure `RESEND_API_KEY`, a verified `EMAIL_FROM` sender, and preferably a dedicated `EMAIL_OTP_SECRET` before enabling public customer registration. Email delivery is not available until those values are configured.
- General customer notifications (request accepted/rejected and work-order progress updates) are not yet wired into this implementation.
- Complete browser E2E, security scanning, and live cookie/proxy smoke tests before production release.
