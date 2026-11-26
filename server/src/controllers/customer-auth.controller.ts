import { Request, Response } from "express";
import { ZodError } from "zod";
import { prisma } from "../config/database";
import { loginCustomerUser, registerCustomerUser } from "../services/auth.service";
import { loginSchema, registerSchema, verifyEmailSchema, resendVerificationSchema } from "../validations/auth.validation";
import { sendEmailVerificationCode, verifyEmailAddress } from "../services/email-verification.service";
import { generateCustomerToken } from "../utils/jwt";
import { sendLoginAlert } from "../services/email.service";

const COOKIE_NAME = "customerAccessToken";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function handleValidationError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Invalid request data",
      errors: error.flatten().fieldErrors,
    });
    return true;
  }

  return false;
}

export async function registerCustomerAccount(req: Request, res: Response) {
  try {
    const input = registerSchema.parse(req.body);
    const user = await registerCustomerUser({
      ...input,
      email: input.email.toLowerCase(),
    });

    await sendEmailVerificationCode(user.id);
    return res.status(202).json({
      success: true,
      message: "Verification code sent. Check your email to activate your account.",
      data: { email: user.email },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "VERIFICATION_RESEND_COOLDOWN") {
      return res.status(202).json({
        success: true,
        message: "A verification email was sent recently. Check your inbox or request another code shortly.",
        data: { email: req.body.email?.toLowerCase() },
      });
    }

    if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists. Please sign in.",
      });
    }

    if (handleValidationError(error, res)) return;
    return res.status(500).json({
      success: false,
      message: "Unable to create customer account",
    });
  }
}

export async function verifyCustomerEmail(req: Request, res: Response) {
  try {
    const { email, code } = verifyEmailSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { accountType: true },
    });
    if (!user || user.accountType !== "CUSTOMER") {
      return res.status(400).json({ success: false, message: "Invalid verification code" });
    }
    await verifyEmailAddress(email, code);
    return res.status(200).json({
      success: true,
      message: "Email verified. You can now sign in.",
      data: { email: email.toLowerCase() },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, message: "Enter a valid email and 6-digit code." });
    }
    const message = error instanceof Error ? error.message : "";
    const status = message === "VERIFICATION_CODE_EXPIRED" ? 410
      : message === "VERIFICATION_ATTEMPTS_EXCEEDED" ? 429 : 400;
    return res.status(status).json({
      success: false,
      message: message === "VERIFICATION_CODE_EXPIRED" ? "The code has expired. Request a new one."
        : message === "VERIFICATION_ATTEMPTS_EXCEEDED" ? "Too many attempts. Request a new code."
        : "Invalid verification code.",
    });
  }
}

export async function resendCustomerVerification(req: Request, res: Response) {
  try {
    const { email } = resendVerificationSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, accountType: true, emailVerifiedAt: true },
    });
    if (user && user.accountType === "CUSTOMER" && !user.emailVerifiedAt) {
      await sendEmailVerificationCode(user.id);
    }
    return res.status(200).json({
      success: true,
      message: "If the account needs verification, a code has been sent.",
      data: null,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (error instanceof Error && error.message === "VERIFICATION_RESEND_COOLDOWN") {
      return res.status(429).json({ success: false, message: "Wait 60 seconds before requesting another code." });
    }
    return res.status(500).json({ success: false, message: "Unable to send a verification code." });
  }
}

export async function loginCustomer(req: Request, res: Response) {
  try {
    const input = loginSchema.parse(req.body);
    const user = await loginCustomerUser({
      ...input,
      email: input.email.toLowerCase(),
    });

    void sendLoginAlert(
      { email: user.email, name: user.name },
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );

    res.cookie(COOKIE_NAME, generateCustomerToken(user.id), COOKIE_OPTIONS);
    return res.status(200).json({
      success: true,
      message: "Customer signed in successfully",
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_NOT_VERIFIED") {
      return res.status(403).json({ success: false, message: "Verify your email address before signing in." });
    }

    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (handleValidationError(error, res)) return;
    return res.status(500).json({
      success: false,
      message: "Unable to sign in",
    });
  }
}

export async function getCustomerAccount(req: Request, res: Response) {
  try {
    if (!req.customer?.id) {
      return res.status(401).json({
        success: false,
        message: "Customer authentication required",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.customer.id },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        customerProfiles: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            workshop: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Customer account retrieved successfully",
      data: user,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve customer account",
    });
  }
}

export function logoutCustomer(_req: Request, res: Response) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  return res.status(200).json({
    success: true,
    message: "Customer signed out successfully",
  });
}
