import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  try {
    const decoded = verifyToken(token);

    // Customer sessions must never grant access to staff endpoints.
    if (decoded.tokenType === "customer") {
      return res.status(401).json({
        success: false,
        message: "Staff authentication required",
      });
    }

    req.user = { id: decoded.sub! };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
}
