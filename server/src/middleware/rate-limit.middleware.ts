import type { NextFunction, Request, RequestHandler, Response } from "express";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

function readPositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Process-local limiter for a single API instance.
 * Multi-instance deployments must replace the backing Map with a shared store.
 */
export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, Bucket>();
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(options.windowMs, 60_000));
  sweep.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = req.ip ?? req.socket.remoteAddress ?? "unknown";
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(options.max - bucket.count, 0);
    res.setHeader("RateLimit-Limit", String(options.max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(Math.ceil((bucket.resetAt - now) / 1000)));

    if (bucket.count > options.max) {
      res.setHeader(
        "Retry-After",
        String(Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1))
      );
      return res.status(429).json({
        success: false,
        message: options.message ?? "Too many requests. Please try again later.",
      });
    }

    return next();
  };
}

const windowMs = readPositiveInt(
  process.env.AUTH_RATE_LIMIT_WINDOW_MS,
  15 * 60 * 1000
);

export const authRateLimiter = createRateLimiter({
  windowMs,
  max: readPositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
  message: "Too many authentication attempts. Please wait and try again.",
});

export const codeRateLimiter = createRateLimiter({
  windowMs,
  max: readPositiveInt(process.env.CODE_RATE_LIMIT_MAX, 10),
  message: "Too many verification attempts. Please wait and try again.",
});
