import { Request, Response, NextFunction } from "express";
import { verifyCustomerToken } from "../utils/jwt";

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
    const decoded = verifyCustomerToken(token);
    req.customer = { id: decoded.sub! };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired customer authentication token",
    });
  }
}
