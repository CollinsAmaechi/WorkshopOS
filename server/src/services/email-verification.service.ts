import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "../config/database";
import { sendWorkflowEmail } from "./email.service";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(userId: string, code: string) {
  const secret = process.env.EMAIL_OTP_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("EMAIL_OTP_SECRET or a 32-character JWT_SECRET must be configured");
  }
  return createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
}

export async function sendEmailVerificationCode(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerifiedAt: true,
      emailVerificationCodeSentAt: true,
    },
  });

  if (!user) throw new Error("ACCOUNT_NOT_FOUND");
  if (user.emailVerifiedAt) throw new Error("EMAIL_ALREADY_VERIFIED");

  if (
    user.emailVerificationCodeSentAt &&
    Date.now() - user.emailVerificationCodeSentAt.getTime() < RESEND_COOLDOWN_MS
  ) {
    throw new Error("VERIFICATION_RESEND_COOLDOWN");
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = new Date();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificationCodeHash: hashCode(user.id, code),
      emailVerificationCodeExpiresAt: new Date(now.getTime() + CODE_TTL_MS),
      emailVerificationAttempts: 0,
    },
  });

  const sent = await sendWorkflowEmail({
    to: user.email,
    subject: "Verify your WorkshopOS email address",
    heading: "Verify your email address",
    message: `Hello ${user.name}, use the verification code below to confirm your email address. This code expires in 10 minutes.`,
    details: [{ label: "Verification code", value: code }],
  });

  if (!sent) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationCodeHash: null,
        emailVerificationCodeExpiresAt: null,
      },
    });
    throw new Error("EMAIL_DELIVERY_FAILED");
  }

  // Start the resend cooldown only after the provider accepts the email.
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerificationCodeSentAt: now },
  });
}

export async function verifyEmailAddress(email: string, code: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: {
      id: true,
      emailVerifiedAt: true,
      emailVerificationCodeHash: true,
      emailVerificationCodeExpiresAt: true,
      emailVerificationAttempts: true,
    },
  });

  if (!user) throw new Error("INVALID_VERIFICATION_CODE");
  if (user.emailVerifiedAt) return;
  if (
    !user.emailVerificationCodeHash ||
    !user.emailVerificationCodeExpiresAt ||
    user.emailVerificationCodeExpiresAt.getTime() <= Date.now()
  ) {
    throw new Error("VERIFICATION_CODE_EXPIRED");
  }
  if (user.emailVerificationAttempts >= MAX_ATTEMPTS) {
    throw new Error("VERIFICATION_ATTEMPTS_EXCEEDED");
  }

  const suppliedHash = Buffer.from(hashCode(user.id, code));
  const storedHash = Buffer.from(user.emailVerificationCodeHash);
  const matches =
    suppliedHash.length === storedHash.length &&
    timingSafeEqual(suppliedHash, storedHash);

  if (!matches) {
    await prisma.user.updateMany({
      where: {
        id: user.id,
        emailVerificationCodeHash: user.emailVerificationCodeHash,
      },
      data: { emailVerificationAttempts: { increment: 1 } },
    });
    throw new Error("INVALID_VERIFICATION_CODE");
  }

  const verified = await prisma.user.updateMany({
    where: {
      id: user.id,
      emailVerifiedAt: null,
      emailVerificationCodeHash: user.emailVerificationCodeHash,
      emailVerificationCodeExpiresAt: { gt: new Date() },
      emailVerificationAttempts: { lt: MAX_ATTEMPTS },
    },
    data: {
      emailVerifiedAt: new Date(),
      emailVerificationCodeHash: null,
      emailVerificationCodeExpiresAt: null,
      emailVerificationCodeSentAt: null,
      emailVerificationAttempts: 0,
    },
  });

  if (verified.count !== 1) throw new Error("INVALID_VERIFICATION_CODE");
}
