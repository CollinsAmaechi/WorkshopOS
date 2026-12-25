import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Prisma, AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { generateCustomerToken } from "../utils/jwt";
import {
  customerLoginSchema,
  customerRegisterSchema,
  verifyCustomerEmailSchema,
  requestCustomerPasswordResetSchema,
  completeCustomerPasswordResetSchema,
} from "../validations/customer-auth.validation";
import { sendEmailVerificationCode, verifyEmailAddress } from "../services/email-verification.service";
import { requestPasswordReset, completePasswordReset } from "../services/password-reset.service";

const COOKIE_NAME = "customerAccessToken";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setCustomerSession(res: Response, userId: string, sessionVersion = 0) {
  res.cookie(COOKIE_NAME, generateCustomerToken(userId, sessionVersion), COOKIE_OPTIONS);
}

export async function registerCustomer(req: Request, res: Response) {
  const parsed = customerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid name, email and password." });
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return res.status(503).json({ success: false, message: "Customer registration is unavailable until email delivery is configured." });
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
      select: { id: true, email: true },
    });

    let verificationEmailSent = false;
    try {
      await sendEmailVerificationCode(user.id);
      verificationEmailSent = true;
    } catch (error) {
      console.error("Customer verification email could not be sent:", error);
    }

    return res.status(201).json({
      success: true,
      message: verificationEmailSent
        ? "Account created. Enter the verification code sent to your email."
        : "Account created, but email delivery is unavailable. Configure the email provider, then request a new code.",
      data: { email: user.email, verificationEmailSent },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    return res.status(500).json({ success: false, message: "Unable to create your account." });
  }
}

export async function verifyCustomerEmail(req: Request, res: Response) {
  const parsed = verifyCustomerEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter your email and the 6-digit verification code." });
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findFirst({
      where: { email, accountType: AccountType.CUSTOMER },
      select: { id: true, name: true, email: true, sessionVersion: true },
    });
    if (!user) return res.status(400).json({ success: false, message: "The verification code is invalid or expired." });

    await verifyEmailAddress(email, parsed.data.code);
    setCustomerSession(res, user.id, user.sessionVersion);
    return res.status(200).json({ success: true, message: "Email verified. You are signed in.", data: user });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "VERIFICATION_ATTEMPTS_EXCEEDED") {
      return res.status(429).json({ success: false, message: "Too many attempts. Request a new verification code." });
    }
    if (message === "VERIFICATION_RESEND_COOLDOWN") {
      return res.status(429).json({ success: false, message: "Please wait before requesting another code." });
    }
    if (message === "EMAIL_DELIVERY_FAILED") {
      return res.status(503).json({ success: false, message: "Email delivery is temporarily unavailable." });
    }
    return res.status(400).json({ success: false, message: "The verification code is invalid or expired." });
  }
}

export async function resendCustomerVerification(req: Request, res: Response) {
  const parsed = requestCustomerPasswordResetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return res.status(503).json({ success: false, message: "Email delivery is not configured." });
  }

  const user = await prisma.user.findFirst({
    where: { email: parsed.data.email.toLowerCase(), accountType: AccountType.CUSTOMER, emailVerifiedAt: null },
    select: { id: true },
  });
  if (user) {
    try {
      await sendEmailVerificationCode(user.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message === "VERIFICATION_RESEND_COOLDOWN") {
        return res.status(200).json({
          success: true,
          message: "If an unverified customer account exists for that email, a code has already been sent recently.",
          data: null,
        });
      }
      return res.status(503).json({ success: false, message: "Verification email delivery is temporarily unavailable." });
    }
  }

  return res.status(200).json({
    success: true,
    message: "If an unverified customer account exists for that email, a new code has been sent.",
    data: null,
  });
}

export async function loginCustomer(req: Request, res: Response) {
  const parsed = customerLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid email and password." });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, name: true, email: true, passwordHash: true, accountType: true, emailVerifiedAt: true, sessionVersion: true },
    });
    if (!user || user.accountType !== AccountType.CUSTOMER ||
        !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }
    if (!user.emailVerifiedAt) {
      return res.status(403).json({ success: false, message: "Verify your email address before signing in." });
    }

    setCustomerSession(res, user.id, user.sessionVersion);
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
      where: { id: req.customer?.id, accountType: AccountType.CUSTOMER, emailVerifiedAt: { not: null } },
      select: { id: true, name: true, email: true },
    });
    if (!user) return res.status(401).json({ success: false, message: "Customer session is no longer valid." });
    return res.status(200).json({ success: true, message: "Customer session retrieved.", data: user });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to retrieve customer session." });
  }
}

export async function requestCustomerPasswordReset(req: Request, res: Response) {
  const parsed = requestCustomerPasswordResetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return res.status(503).json({ success: false, message: "Password recovery is unavailable until email delivery is configured." });
  }

  try {
    await requestPasswordReset(parsed.data.email, AccountType.CUSTOMER);
  } catch (error) {
    console.error("Customer password reset request failed:", error);
  }
  return res.status(200).json({
    success: true,
    message: "If a verified customer account exists for that email, a password reset code has been sent.",
    data: null,
  });
}

export async function completeCustomerPasswordReset(req: Request, res: Response) {
  const parsed = completeCustomerPasswordResetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Enter a valid email, 6-digit code and password of at least 8 characters." });
  }

  try {
    await completePasswordReset(
      parsed.data.email,
      parsed.data.code,
      parsed.data.newPassword,
      AccountType.CUSTOMER,
    );
    return res.status(200).json({ success: true, message: "Password reset successfully. Sign in with your new password.", data: null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "PASSWORD_RESET_ATTEMPTS_EXCEEDED") {
      return res.status(429).json({ success: false, message: "Too many attempts. Request a new reset code." });
    }
    if (message === "PASSWORD_RESET_CODE_INVALID") {
      return res.status(400).json({ success: false, message: "The reset code is invalid or has expired. Request a new one." });
    }
    return res.status(500).json({ success: false, message: "Unable to reset the password." });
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
