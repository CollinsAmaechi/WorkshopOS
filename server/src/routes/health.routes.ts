import { Router } from "express";
import { prisma } from "../config/database";
import type { Request, Response } from "express";

const router = Router();

router.get("/live", (_req, res) => {
  return res.status(200).json({
    success: true,
    message: "WorkshopOS API process is alive",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

async function readiness(_req: Request, res: Response) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      success: true,
      message: "WorkshopOS API is ready",
      status: "ready",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      success: false,
      message: "API is running but database is unavailable",
      status: "not_ready",
      database: "disconnected",
    });
  }
}

// Preserve the original URL for existing health monitors.
router.get("/", readiness);
router.get("/ready", readiness);

export default router;
