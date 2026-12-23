import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

type HttpError = Error & { status?: number; statusCode?: number; type?: string };

function getClientErrorStatus(error: HttpError): number | undefined {
  const status = error.statusCode ?? error.status;
  return typeof status === "number" && status >= 400 && status < 500
    ? status
    : undefined;
}

export function notFoundHandler(_req: Request, res: Response) {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return res.status(409).json({
          success: false,
          message: "A conflicting record already exists",
        });
      case "P2003":
        return res.status(400).json({
          success: false,
          message: "Referenced record does not exist or is still in use",
        });
      case "P2023":
        return res.status(400).json({
          success: false,
          message: "Invalid identifier",
        });
      case "P2025":
        return res.status(404).json({
          success: false,
          message: "Record not found",
        });
    }
  }

  if (error instanceof Error) {
    const status = getClientErrorStatus(error as HttpError);
    if (status) {
      const httpError = error as HttpError;
      const message =
        httpError.type === "entity.parse.failed"
          ? "Malformed JSON body"
          : httpError.type === "entity.too.large"
            ? "Request body is too large"
            : error.message;
      return res.status(status).json({ success: false, message });
    }
  }

  console.error("Unhandled request error:", error);
  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}
