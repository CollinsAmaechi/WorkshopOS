import { Request, Response } from "express";
import { registerUser, loginUser, getCurrentUser as getCurrentUserService } from "../services/auth.service";
import { registerSchema, loginSchema } from "../validations/auth.validation";
import { authenticate } from "../middleware/auth.middleware";
import { generateStaffToken } from "../utils/jwt";

// POST /api/auth/register
// Register a new user
export const register = async (req: Request, res: Response) => {
  try {
    // Validate using Zod schemas
    const { name, email, password } = registerSchema.parse(req.body);

    const normalizedEmail = email.toLowerCase();
    const user = await registerUser({ name, email: normalizedEmail, password });

    // Generate JWT token
    const token = generateStaffToken(user.id);

    // Set HTTP-only cookie
    res.cookie("accessToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user,
    });
  } catch (error) {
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
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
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