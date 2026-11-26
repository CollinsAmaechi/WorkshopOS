import { Request, Response } from "express";
import { AccountType } from "@prisma/client";
import { ZodError } from "zod";
import { requestPasswordResetSchema, completePasswordResetSchema } from "../validations/auth.validation";
import { completePasswordReset, requestPasswordReset } from "../services/password-reset.service";

function createHandlers(accountType: AccountType) {
  return {
    request: async (req: Request, res: Response) => {
      try {
        const { email } = requestPasswordResetSchema.parse(req.body);
        await requestPasswordReset(email, accountType);
        return res.status(200).json({
          success: true,
          message: "If an account exists for that email, a password reset code has been sent.",
          data: null,
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({ success: false, message: "Enter a valid email address." });
        }
        return res.status(500).json({ success: false, message: "Unable to process the password reset request." });
      }
    },
    complete: async (req: Request, res: Response) => {
      try {
        const { email, code, newPassword } = completePasswordResetSchema.parse(req.body);
        await completePasswordReset(email, code, newPassword, accountType);
        return res.status(200).json({ success: true, message: "Password reset successfully. Sign in with your new password.", data: null });
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({ success: false, message: "Enter a valid email, 6-digit code and password of at least 8 characters." });
        }
        const message = error instanceof Error ? error.message : "";
        if (message === "PASSWORD_RESET_ATTEMPTS_EXCEEDED") {
          return res.status(429).json({ success: false, message: "Too many attempts. Request a new reset code." });
        }
        if (message === "PASSWORD_RESET_CODE_INVALID") {
          return res.status(400).json({ success: false, message: "The reset code is invalid or has expired. Request a new one." });
        }
        return res.status(500).json({ success: false, message: "Unable to reset the password." });
      }
    },
  };
}

export const staffPasswordReset = createHandlers(AccountType.STAFF);
export const customerPasswordReset = createHandlers(AccountType.CUSTOMER);
