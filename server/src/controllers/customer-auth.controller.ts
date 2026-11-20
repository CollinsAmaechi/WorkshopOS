import { Request, Response } from "express";
import { ZodError } from "zod";
import { prisma } from "../config/database";
import { loginCustomerUser, registerCustomerUser } from "../services/auth.service";
import { loginSchema, registerSchema } from "../validations/auth.validation";
import { generateCustomerToken } from "../utils/jwt";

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

    res.cookie(COOKIE_NAME, generateCustomerToken(user.id), COOKIE_OPTIONS);
    return res.status(201).json({
      success: true,
      message: "Customer account created successfully",
      data: user,
    });
  } catch (error) {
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

export async function loginCustomer(req: Request, res: Response) {
  try {
    const input = loginSchema.parse(req.body);
    const user = await loginCustomerUser({
      ...input,
      email: input.email.toLowerCase(),
    });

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
