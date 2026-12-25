import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { sendWorkflowEmail } from "./email.service";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashResetCode(userId: string, code: string) {
  const secret = process.env.EMAIL_OTP_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("EMAIL_OTP_SECRET or a 32-character JWT_SECRET must be configured");
  }
  return createHmac("sha256", secret).update(`password-reset:${userId}:${code}`).digest("hex");
}

export async function requestPasswordReset(email: string, accountType: AccountType) {
  const user = await prisma.user.findFirst({
    where: { email: email.trim().toLowerCase(), accountType, emailVerifiedAt: { not: null } },
    select: { id: true, name: true, email: true, passwordReset: true },
  });

  // The caller always returns the same public response whether the account exists or not.
  if (!user) return;
  const now = new Date();
  if (user.passwordReset?.sentAt && now.getTime() - user.passwordReset.sentAt.getTime() < RESEND_COOLDOWN_MS) {
    return;
  }

  const previousSentAt = user.passwordReset?.sentAt ?? null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashResetCode(user.id, code);
  await prisma.passwordReset.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      codeHash,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      sentAt: now,
      attempts: 0,
    },
    update: {
      codeHash,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      sentAt: now,
      attempts: 0,
    },
  });

  const sent = await sendWorkflowEmail({
    to: user.email,
    subject: "Reset your WorkshopOS password",
    heading: "Your password reset code",
    message: `Hello ${user.name}, use the code below to reset your WorkshopOS password. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    details: [{ label: "Password reset code", value: code }],
  });

  if (!sent) {
    await prisma.passwordReset.update({
      where: { userId: user.id },
      data: { codeHash: null, expiresAt: null, sentAt: previousSentAt },
    });
    throw new Error("PASSWORD_RESET_EMAIL_FAILED");
  }
 
}

export async function completePasswordReset(
  email: string,
  code: string,
  newPassword: string,
  accountType: AccountType,
) {
  const user = await prisma.user.findFirst({
    where: { email: email.trim().toLowerCase(), accountType, emailVerifiedAt: { not: null } },
    select: {
      id: true,
      passwordReset: {
        select: { codeHash: true, expiresAt: true, attempts: true },
      },
    },
  });
  const reset = user?.passwordReset;
  if (!user || !reset?.codeHash || !reset.expiresAt || reset.expiresAt.getTime() <= Date.now()) {
    throw new Error("PASSWORD_RESET_CODE_INVALID");
  }
  if (reset.attempts >= MAX_ATTEMPTS) throw new Error("PASSWORD_RESET_ATTEMPTS_EXCEEDED");

  const suppliedHash = Buffer.from(hashResetCode(user.id, code));
  const storedHash = Buffer.from(reset.codeHash);
  const matches = suppliedHash.length === storedHash.length && timingSafeEqual(suppliedHash, storedHash);

  if (!matches) {
    await prisma.passwordReset.updateMany({
      where: { userId: user.id, codeHash: reset.codeHash },
      data: { attempts: { increment: 1 } },
    });
    throw new Error("PASSWORD_RESET_CODE_INVALID");
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash, sessionVersion: { increment: 1 } } }),
    prisma.passwordReset.delete({ where: { userId: user.id } }),
  ]);
}
