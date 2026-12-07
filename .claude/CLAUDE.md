# WorkshopOS: agent and contributor notes

Multi-tenant workshop management SaaS. One user can belong to several workshops with different roles.
Keep this file short and true. If a statement here stops being true, fix or delete it.

## Stack
- `client/`: React 19 + TypeScript + Vite, linted with oxlint. Calls the API through `src/lib/api.ts`.
- `server/`: Express 4 + TypeScript, Prisma 6 on PostgreSQL, Zod validation, JWT in an httpOnly cookie.
- pnpm workspaces (`pnpm-workspace.yaml`). Use pnpm only; never commit `package-lock.json`.

## Commands (repo root)
```bash
pnpm install
pnpm --filter server run prisma:generate
pnpm dev        # client (Vite, :5173) and server (:3000) together
pnpm build      # server tsc, then client tsc + vite build
pnpm test       # runs every package's test script
pnpm lint       # client oxlint
```
Before finishing any change, run the build. A change is not done until it builds.

## Server layout and rules
- `routes/` wires middleware to `controllers/`; `controllers/` parse input with Zod and shape responses; `services/` own business logic and Prisma access.
- Responses use `{ success, message, data }`.
- Every workshop-scoped route goes through `authenticate`, `workshopExists`, `userBelongsToWorkshop` and, where needed, `hasWorkshopPermission(role)`.
- Every query on workshop data must filter by `workshopId`. Never trust an id from the URL or body without scoping it to the workshop.
- Role order: OWNER > MANAGER > TECHNICIAN / STOREKEEPER.
- Stock quantity changes only through stock movements, inside a transaction.
- Prefer conditional `updateMany` inside `$transaction` over read-then-write for anything with a state machine (status changes, assignment, stock).

## Security
- Secrets come from environment variables. `server/.env` is gitignored; `server/.env.example` lists only variables the code reads.
- Never commit cookies, tokens or `.env` files, including curl cookie jars (`*cookies.txt` is ignored).
- Credential and one-time-code endpoints (login, register, verification, password reset, invitation accept) must be rate limited.

## Conventions
- The server compiles in strict mode; avoid `any` in both packages.
- New server behaviour gets a test in `server/src/**/*.test.ts` (Node's built-in test runner via tsx).
- Update `PROJECT_STATE.md` when a milestone changes, and add an entry to `SESSION_LOG.md` for each working session.
