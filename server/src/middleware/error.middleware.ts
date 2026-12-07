import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

type HttpLikeError = Error & { statusCode: number; type?: string };
function hasStatusCode(error: unknown): error is HttpLikeError {
  return error instanceof Error &&
    typeof (error as { statusCode?: unknown }).statusCode === "number";
}
export function notFoundHandler(_req: Request, res: Response) {
  return res.status(404).json({ success: false, message: "Route not found" });
}
export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) {
    return res.status(400).json({ success: false, message: "Validation failed", errors: error.issues });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002": return res.status(409).json({ success: false, message: "A conflicting record already exists" });
      case "P2003": return res.status(400).json({ success: false, message: "Referenced record does not exist or is still in use" });
      case "P2023": return res.status(400).json({ success: false, message: "Invalid identifier" });
      case "P2025": return res.status(404).json({ success: false, message: "Record not found" });
    }
  }
  if (hasStatusCode(error) && error.statusCode >= 400 && error.statusCode < 500) {
    const message = error.type === "entity.parse.failed" ? "Malformed JSON body"
      : error.type === "entity.too.large" ? "Request body is too large" : error.message;
    return res.status(error.statusCode).json({ success: false, message });
  }
  console.error("Unhandled error:", error);
  return res.status(500).json({ success: false, message: "Internal server error" });
}
