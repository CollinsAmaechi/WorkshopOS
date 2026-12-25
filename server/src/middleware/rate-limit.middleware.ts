import type { NextFunction, Request, RequestHandler, Response } from "express";
import { prisma } from "../config/database";

interface RateLimitOptions {
  id: string;
  windowMs: number;
  max: number;
  message?: string;
}

function readPositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Shared PostgreSQL-backed fixed-window limiter.
 * All API replicas use the same atomic upsert, so limits do not reset per process.
 * The migration creating RateLimitBucket must be deployed before this version is released.
 */
export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  let requestsSinceCleanup = 0;

  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const key = `${options.id}:${ip}`;

    try {
      const rows = await prisma.$queryRaw<Array<{ count: number; resetInSeconds: number }>>`
        INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
        VALUES (${key}, 1, NOW() + (${options.windowMs} * INTERVAL '1 millisecond'))
        ON CONFLICT ("key") DO UPDATE
        SET
          "count" = CASE
            WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
            ELSE "RateLimitBucket"."count" + 1
          END,
          "resetAt" = CASE
            WHEN "RateLimitBucket"."resetAt" <= NOW() THEN EXCLUDED."resetAt"
            ELSE "RateLimitBucket"."resetAt"
          END
        RETURNING
          "count",
          GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("resetAt" - NOW()))))::int AS "resetInSeconds"
      `;

      const bucket = rows[0];
      if (!bucket) throw new Error("Rate limiter returned no bucket.");

      res.setHeader("RateLimit-Limit", String(options.max));
      res.setHeader("RateLimit-Remaining", String(Math.max(options.max - bucket.count, 0)));
      res.setHeader("RateLimit-Reset", String(bucket.resetInSeconds));

      requestsSinceCleanup += 1;
      if (requestsSinceCleanup >= 250) {
        requestsSinceCleanup = 0;
        void prisma.$executeRaw`DELETE FROM "RateLimitBucket" WHERE "resetAt" <= NOW()`
          .catch((error: unknown) => console.warn("Rate-limit cleanup failed:", error));
      }

      if (bucket.count > options.max) {
        res.setHeader("Retry-After", String(bucket.resetInSeconds));
        return res.status(429).json({
          success: false,
          message: options.message ?? "Too many requests. Please try again later.",
        });
      }

      return next();
    } catch (error) {
      // Fail closed: an unavailable shared limiter must not silently disable abuse controls.
      console.error("Shared rate limiter unavailable:", error);
      return res.status(503).json({
        success: false,
        message: "Request protection is temporarily unavailable. Please try again shortly.",
      });
    }
  };
}

const windowMs = readPositiveInt(
  process.env.AUTH_RATE_LIMIT_WINDOW_MS,
  15 * 60 * 1000
);

export const authRateLimiter = createRateLimiter({
  id: "auth",
  windowMs,
  max: readPositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
  message: "Too many authentication attempts. Please wait and try again.",
});

export const codeRateLimiter = createRateLimiter({
  id: "customer-auth-code",
  windowMs,
  max: readPositiveInt(process.env.CODE_RATE_LIMIT_MAX, 10),
  message: "Too many verification attempts. Please wait and try again.",
});
