import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import express, { Router } from "express";
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";
import { ZodError, z } from "zod";
import { errorHandler, notFoundHandler } from "../middleware/error.middleware";
import { createRateLimiter } from "../middleware/rate-limit.middleware";
import { uuidParams } from "../middleware/validate-params.middleware";
import {
  createStockMovementSchema,
  createInventoryItemSchema,
} from "../validations/inventory.validation";
import { verifyStaffToken } from "../utils/jwt";

async function withServer(
  configure: (app: express.Express) => void,
  run: (baseUrl: string) => Promise<void>
) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  configure(app);
  app.use("/api", notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
}

const VALID_ID = "4e9b3519-ac45-4c9e-aa5e-d3186cb86bb1";

test("malformed UUID params return 400 instead of reaching the handler", async () => {
  await withServer(
    (app) => {
      const router = Router();
      uuidParams(router, ["itemId"]);
      router.get("/items/:itemId", (req, res) =>
        res.json({ success: true, id: req.params.itemId })
      );
      app.use("/api", router);
    },
    async (base) => {
      const bad = await fetch(`${base}/api/items/not-a-uuid`);
      assert.equal(bad.status, 400);
      assert.equal((await bad.json()).message, "Invalid itemId");

      const good = await fetch(`${base}/api/items/${VALID_ID}`);
      assert.equal(good.status, 200);
    }
  );
});

test("rate limiter blocks after the configured maximum and sets Retry-After", async () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });

  await withServer(
    (app) => {
      app.post("/api/login", limiter, (_req, res) => res.json({ success: true }));
    },
    async (base) => {
      const statuses: number[] = [];
      let last: Response | undefined;
      for (let i = 0; i < 4; i += 1) {
        last = await fetch(`${base}/api/login`, { method: "POST" });
        statuses.push(last.status);
      }

      assert.deepEqual(statuses, [200, 200, 429, 429]);
      assert.ok(Number(last?.headers.get("retry-after")) >= 1);
    }
  );
});

test("error handler maps known failures to JSON without leaking details", async () => {
  await withServer(
    (app) => {
      app.post("/api/body", (_req, res) => res.json({ success: true }));
      app.get("/api/zod", () => {
        throw new ZodError([]);
      });
      app.get("/api/zod-real", () => {
        z.object({ a: z.string() }).parse({});
      });
      app.get("/api/uuid", () => {
        throw new Prisma.PrismaClientKnownRequestError("bad uuid", {
          code: "P2023",
          clientVersion: "test",
        });
      });
      app.get("/api/unique", () => {
        throw new Prisma.PrismaClientKnownRequestError("dup", {
          code: "P2002",
          clientVersion: "test",
        });
      });
      app.get("/api/boom", () => {
        throw new Error("secret internal detail");
      });
    },
    async (base) => {
      const malformed = await fetch(`${base}/api/body`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not json",
      });
      assert.equal(malformed.status, 400);
      assert.equal((await malformed.json()).message, "Malformed JSON body");

      const tooLarge = await fetch(`${base}/api/body`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pad: "x".repeat(5000) }),
      });
      assert.equal(tooLarge.status, 413);

      assert.equal((await fetch(`${base}/api/zod`)).status, 400);
      assert.equal((await fetch(`${base}/api/zod-real`)).status, 400);
      assert.equal((await fetch(`${base}/api/uuid`)).status, 400);
      assert.equal((await fetch(`${base}/api/unique`)).status, 409);
      assert.equal((await fetch(`${base}/api/missing`)).status, 404);

      const boom = await fetch(`${base}/api/boom`);
      assert.equal(boom.status, 500);
      const body = JSON.stringify(await boom.json());
      assert.ok(!body.includes("secret internal detail"));
    }
  );
});

test("inventory numbers reject blanks, nulls and out-of-range values", () => {
  const base = { name: "Brake pad", sku: "BP-100" };

  assert.equal(createInventoryItemSchema.safeParse({ ...base, minStock: "" }).success, false);
  assert.equal(createInventoryItemSchema.safeParse({ ...base, unitPrice: null }).success, false);
  assert.equal(createInventoryItemSchema.safeParse({ ...base, minStock: 2_000_000_000 }).success, false);
  assert.equal(createInventoryItemSchema.safeParse({ ...base, unitPrice: 1e12 }).success, false);

  const ok = createInventoryItemSchema.parse({ ...base, minStock: "5", unitPrice: "12.5" });
  assert.equal(ok.minStock, 5);
  assert.equal(ok.unitPrice, 12.5);

  const defaults = createInventoryItemSchema.parse(base);
  assert.equal(defaults.minStock, 0);
  assert.equal(defaults.unitPrice, 0);

  assert.equal(createStockMovementSchema.safeParse({ type: "IN", quantity: 0 }).success, false);
  assert.equal(createStockMovementSchema.safeParse({ type: "IN", quantity: "" }).success, false);
  assert.equal(createStockMovementSchema.safeParse({ type: "IN", quantity: 2_000_000_000 }).success, false);
  assert.equal(createStockMovementSchema.safeParse({ type: "IN", quantity: "10" }).success, true);
});

test("tokens signed with the none algorithm or a foreign HS512 header are rejected", () => {
  const unsigned = jwt.sign({ sub: "attacker" }, "", { algorithm: "none" });
  assert.throws(() => verifyStaffToken(unsigned));

  const hs512 = jwt.sign({ sub: "attacker" }, "x".repeat(40), { algorithm: "HS512" });
  assert.throws(() => verifyStaffToken(hs512));
});
