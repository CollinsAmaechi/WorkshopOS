import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import express, { Router } from "express";
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import { errorHandler, notFoundHandler } from "../middleware/error.middleware";
import { createRateLimiter } from "../middleware/rate-limit.middleware";
import { uuidParams } from "../middleware/validate-params.middleware";
import { generateToken, verifyToken } from "../utils/jwt";

const TEST_SECRET = "workshopos-test-master-secret-at-least-32-characters";
const VALID_ID = "4e9b3519-ac45-4c9e-aa5e-d3186cb86bb1";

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
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("JWT generation uses HS256 and verifies a valid subject", () => {
  const token = generateToken("user-123");
  const decoded = verifyToken(token);
  assert.equal(decoded.sub, "user-123");
  assert.equal(jwt.decode(token, { complete: true })?.header.alg, "HS256");
});

test("JWT verification rejects unsigned and non-HS256 tokens", () => {
  const unsigned = jwt.sign({ sub: "attacker" }, "", { algorithm: "none" });
  const hs512 = jwt.sign({ sub: "attacker" }, TEST_SECRET, { algorithm: "HS512" });
  assert.throws(() => verifyToken(unsigned));
  assert.throws(() => verifyToken(hs512));
});

test("UUID route parameters reject malformed identifiers", async () => {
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

test(
  "shared rate limiter blocks requests above the configured limit",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
  const limiter = createRateLimiter({ id: `hardening-${randomUUID()}`, windowMs: 60_000, max: 2 });
  await withServer(
    (app) => app.post("/api/login", limiter, (_req, res) => res.json({ success: true })),
    async (base) => {
      const statuses: number[] = [];
      let last: Response | undefined;
      for (let index = 0; index < 4; index += 1) {
        last = await fetch(`${base}/api/login`, { method: "POST" });
        statuses.push(last.status);
      }
      assert.deepEqual(statuses, [200, 200, 429, 429]);
      assert.ok(Number(last?.headers.get("retry-after")) >= 1);
    }
  );
  },
);

test("global error boundary returns safe JSON errors", async () => {
  await withServer(
    (app) => {
      app.post("/api/body", (_req, res) => res.json({ success: true }));
      app.get("/api/zod", () => {
        throw new ZodError([]);
      });
      app.get("/api/duplicate", () => {
        throw new Prisma.PrismaClientKnownRequestError("duplicate", {
          code: "P2002",
          clientVersion: "test",
        });
      });
      app.get("/api/reference-conflict", () => {
        throw new Prisma.PrismaClientKnownRequestError("foreign key conflict", {
          code: "P2003",
          clientVersion: "test",
        });
      });
      app.get("/api/internal", () => {
        throw new Error("sensitive internal detail");
      });
    },
    async (base) => {
      const malformed = await fetch(`${base}/api/body`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-json",
      });
      assert.equal(malformed.status, 400);
      assert.equal((await malformed.json()).message, "Malformed JSON body");

      const oversized = await fetch(`${base}/api/body`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: "x".repeat(2_000) }),
      });
      assert.equal(oversized.status, 413);

      assert.equal((await fetch(`${base}/api/zod`)).status, 400);
      assert.equal((await fetch(`${base}/api/duplicate`)).status, 409);
      assert.equal((await fetch(`${base}/api/reference-conflict`)).status, 409);
      assert.equal((await fetch(`${base}/api/not-found`)).status, 404);

      const internal = await fetch(`${base}/api/internal`);
      assert.equal(internal.status, 500);
      const body = JSON.stringify(await internal.json());
      assert.equal(body.includes("sensitive internal detail"), false);
    }
  );
});
