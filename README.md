# WorkshopOS

A multi-workshop management platform. Teams track work orders, parts inventory, assets, suppliers, customers and maintenance in one place, with access controlled by role.

For what is built right now and what is next, read [`PROJECT_STATE.md`](PROJECT_STATE.md). Day-to-day history is in [`SESSION_LOG.md`](SESSION_LOG.md) and [`CHANGELOG.md`](CHANGELOG.md).

## Stack

| Layer | Tech |
| --- | --- |
| Client | React 19, TypeScript, Vite, oxlint |
| API | Express 4, TypeScript, Zod |
| Data | PostgreSQL, Prisma 6 |
| Auth | JWT in an httpOnly cookie, bcrypt password hashes |
| Tooling | pnpm workspaces, Node 22+ |

## Roles

A user can belong to several workshops with a different role in each.

| Role | Can |
| --- | --- |
| OWNER | Everything, including inviting members |
| MANAGER | Manage work orders, inventory, customers, suppliers, assets and maintenance |
| TECHNICIAN | See work orders, update the status of orders assigned to them, work on tasks |
| STOREKEEPER | Manage inventory and stock movements |

## Customer portal

The customer-facing interface is available at `/customer` in the customer-portal implementation branch. Customers can create an account, discover workshops, submit service requests, track request status and cancel pending requests. Workshop owners and managers review incoming requests in the staff application; accepting a request creates a linked work order.

Customer accounts use a separate JWT audience and HTTP-only cookie from staff accounts. See [Customer Portal documentation](docs/CUSTOMER_PORTAL.md) for endpoints and security boundaries.

**Release status:** customer registration, email verification, password recovery, and customer workflow notifications are implemented. Playwright browser workflows and the OWASP ZAP baseline passed in the merged release PR. Public registration and password recovery will continue returning HTTP 503 until the Render API has a verified Resend sender and the required secrets. Actual email delivery still needs a live provider check.

## Getting started

Requirements: Node 22.12+, pnpm 10, and a PostgreSQL database.

```bash
pnpm install
cp server/.env.example server/.env   # then fill in DATABASE_URL and the JWT secret(s)
pnpm --filter server run prisma:generate
pnpm --filter server run prisma:migrate
pnpm dev
```

The client runs on http://localhost:5173 and proxies `/api` to the API on http://localhost:3000.

## Scripts

Run from the repository root.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start client and server with hot reload |
| `pnpm build` | Compile the server, then type-check and build the client |
| `pnpm test` | Run every package's tests (packages without tests are skipped) |
| `pnpm lint` | Lint the client |

Use pnpm only. Do not add `package-lock.json`.

## Project structure

```
WorkshopOS/
├── client/                  React app (Vite)
│   └── src/
│       ├── lib/api.ts       fetch wrapper that unwraps { success, message, data }
│       └── *.tsx            screens and components
├── server/
│   ├── prisma/              schema.prisma and migrations
│   └── src/
│       ├── routes/          URL -> middleware -> controller
│       ├── controllers/     input parsing (Zod) and responses
│       ├── services/        business rules and Prisma queries
│       ├── middleware/      authentication, workshop membership and role checks
│       ├── validations/     Zod schemas
│       └── utils/           JWT helpers
├── docs/                    engineering checklist and code review process
├── PROJECT_STATE.md         current status and next steps
└── SESSION_LOG.md           working log
```

## API conventions

- Every response is `{ success, message, data? }`.
- Workshop data lives under `/api/workshops/:workshopId/...` and is checked for authentication, workshop membership and role on every request.
- Inputs are validated with Zod; invalid input returns 400.

## Contributing

- Branch from `main` and open a pull request; make sure `pnpm build` and `pnpm test` pass first.
- Follow [`docs/ENGINEERING_CHECKLIST.md`](docs/ENGINEERING_CHECKLIST.md) and [`docs/CODE_REVIEW_PROCESS.md`](docs/CODE_REVIEW_PROCESS.md).
- Never commit `.env` files, cookies or tokens.

## License

ISC
