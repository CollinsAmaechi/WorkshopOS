import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Prisma, AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { generateCustomerToken } from "../utils/jwt";
import { customerLoginSchema, customerRegisterSchema } from "../validations/customer-auth.validation";

const COOKIE_NAME = "customerAccessToken";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setCustomerSession(res: Response, userId: string) {
  res.cookie(COOKIE_NAME, generateCustomerToken(userId), COOKIE_OPTIONS);
}

export async function registerCustomer(req: Request, res: Response) {
  const parsed = customerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid name, email and password." });
  }

  try {
    const input = parsed.data;
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: await bcrypt.hash(input.password, 12),
        accountType: AccountType.CUSTOMER,
      },
      select: { id: true, name: true, email: true },
    });
    setCustomerSession(res, user.id);
    return res.status(201).json({ success: true, message: "Customer account created.", data: user });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    return res.status(500).json({ success: false, message: "Unable to create your account." });
  }
}

export async function loginCustomer(req: Request, res: Response) {
  const parsed = customerLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid email and password." });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, name: true, email: true, passwordHash: true, accountType: true },
    });
    if (!user || user.accountType !== AccountType.CUSTOMER ||
        !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    setCustomerSession(res, user.id);
    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      data: { id: user.id, name: user.name, email: user.email },
    });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to sign in." });
  }
}

export async function getCustomerSession(req: Request, res: Response) {
  try {
    const user = await prisma.user.findFirst({
      where: { id: req.customer?.id, accountType: AccountType.CUSTOMER },
      select: { id: true, name: true, email: true },
    });
    if (!user) return res.status(401).json({ success: false, message: "Customer session is no longer valid." });
    return res.status(200).json({ success: true, message: "Customer session retrieved.", data: user });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to retrieve customer session." });
  }
}

export function logoutCustomer(_req: Request, res: Response) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  return res.status(200).json({ success: true, message: "Signed out successfully.", data: null });
}
