import type { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export function uuidParams(router: Router, names: string[]) {
  for (const name of names) {
    router.param(name, (_req: Request, res: Response, next: NextFunction, value: string) => {
      if (!uuidSchema.safeParse(value).success) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${name}`,
        });
      }
      return next();
    });
  }
}
