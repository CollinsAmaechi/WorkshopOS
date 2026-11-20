import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";

export function authenticateCustomer(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.customerAccessToken;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Customer authentication required",
    });
  }

  try {
    const decoded = verifyToken(token);

    if (decoded.tokenType !== "customer") {
      return res.status(401).json({
        success: false,
        message: "Invalid customer authentication token",
      });
    }

    req.user = { id: decoded.sub! };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired customer authentication token",
    });
  }
}
