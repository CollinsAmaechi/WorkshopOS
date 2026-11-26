import { Request, Response, NextFunction } from "express";
import { verifyStaffToken } from "../utils/jwt";

export function authenticateStaff(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Staff authentication required",
    });
  }

  try {
    const decoded = verifyStaffToken(token);
    const staffId = decoded.sub!;

    req.staff = { id: staffId };
    // Preserve the existing staff-controller contract during the route migration.
    req.user = { id: staffId };

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired staff authentication token",
    });
  }
}

// Existing route modules use authenticate; it now explicitly means staff auth.
export const authenticate = authenticateStaff;
