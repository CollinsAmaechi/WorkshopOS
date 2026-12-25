import type { Request, Response, NextFunction } from "express";
import { AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { verifyCustomerToken } from "../utils/jwt";

export async function authenticateCustomer(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.customerAccessToken;
  if (!token) {
    return res.status(401).json({ success: false, message: "Customer authentication required" });
  }

  try {
    const decoded = verifyCustomerToken(token);
    const user = await prisma.user.findFirst({
      where: {
        id: decoded.sub as string,
        accountType: AccountType.CUSTOMER,
        emailVerifiedAt: { not: null },
      },
      select: { id: true, sessionVersion: true },
    });

    if (!user || decoded.sv !== user.sessionVersion) {
      return res.status(401).json({ success: false, message: "Customer session is invalid or has expired" });
    }

    req.customer = { id: user.id };
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired customer session" });
  }
}
