import { Request, Response } from "express";
import { ZodError } from "zod";
import { prisma } from "../config/database";
import { sendEmailVerificationCode, verifyEmailAddress } from "../services/email-verification.service";
import { registerUser, loginUser, getCurrentUser as getCurrentUserService } from "../services/auth.service";
import { registerSchema, loginSchema, verifyEmailSchema, resendVerificationSchema } from "../validations/auth.validation";
import { authenticate } from "../middleware/auth.middleware";
import { generateStaffToken } from "../utils/jwt";
import { sendLoginAlert } from "../services/email.service";

// POST /api/auth/register
// Register a new user
export const register = async (req: Request, res: Response) => {
  try {
    // Validate using Zod schemas
    const { name, email, password } = registerSchema.parse(req.body);

    const normalizedEmail = email.toLowerCase();
    const user = await registerUser({ name, email: normalizedEmail, password });

    await sendEmailVerificationCode(user.id);

    return res.status(202).json({
      success: true,
      message: "Verification code sent. Check your email to activate your account.",
      data: { email: user.email },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, message: "Invalid registration details." });
    }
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
        message: "Email already exists",
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// POST /api/auth/verify-email
export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { email, code } = verifyEmailSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { accountType: true },
    });
    if (!user || user.accountType !== "STAFF") {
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
};

// POST /api/auth/resend-verification
export const resendVerification = async (req: Request, res: Response) => {
  try {
    const { email } = resendVerificationSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, accountType: true, emailVerifiedAt: true },
    });
    if (user && user.accountType === "STAFF" && !user.emailVerifiedAt) {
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
};

// POST /api/auth/login
// Authenticate user and return JWT token
export const login = async (req: Request, res: Response) => {
  try {
    // Validate using Zod schemas
    const { email, password } = loginSchema.parse(req.body);

    const normalizedEmail = email.toLowerCase();
    const { id, ...userData } = await loginUser({ email: normalizedEmail, password });

    // Generate JWT token
    const token = generateStaffToken(id);

    // Set HTTP-only cookie
    void sendLoginAlert(
      { email: userData.email, name: userData.name },
      { ipAddress: req.ip, userAgent: req.get("user-agent") }
    );

    res.cookie("accessToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      message: "User logged in successfully",
      data: userData,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_NOT_VERIFIED") {
      return res.status(403).json({ success: false, message: "Verify your email address before signing in." });
    }
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, message: "Enter a valid email and password." });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET /api/auth/me
// Get current authenticated user
export const getCurrentUser = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await getCurrentUserService(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// POST /api/auth/logout
// Logout user by clearing the authentication cookie
export const logout = async (_req: Request, res: Response) => {
  res.cookie("accessToken", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 0, // Immediately expire the cookie
  });

  res.status(200).json({
    success: true,
    message: "User logged out successfully",
  });
};