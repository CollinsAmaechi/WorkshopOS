import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { sendEmailVerificationCode, verifyEmailAddress } from "../services/email-verification.service";
import { completePasswordReset, requestPasswordReset } from "../services/password-reset.service";

test(
  "customer email verification and password reset are time-limited and invalidate sessions",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    const email = `customer-auth-${suffix}@example.test`;
    const originalFetch = globalThis.fetch;
    const originalApiKey = process.env.RESEND_API_KEY;
    const originalEmailFrom = process.env.EMAIL_FROM;
    const originalOtpSecret = process.env.EMAIL_OTP_SECRET;
    const sentCodes: string[] = [];

    process.env.RESEND_API_KEY = "test-resend-key";
    process.env.EMAIL_FROM = "WorkshopOS <test@example.test>";
    process.env.EMAIL_OTP_SECRET = "test-email-otp-secret-with-at-least-32-characters";

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body ?? "{}")) as { text?: string };
      const match = payload.text?.match(/code:\s*(\d{6})/i);
      if (match) sentCodes.push(match[1]);
      return new Response(JSON.stringify({ id: "test-email-id" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    let userId: string | undefined;
    try {
      await prisma.$connect();
      const user = await prisma.user.create({
        data: {
          name: "Email Verification Customer",
          email,
          passwordHash: await bcrypt.hash("InitialPassword123", 12),
          accountType: AccountType.CUSTOMER,
        },
        select: { id: true },
      });
      userId = user.id;

      await sendEmailVerificationCode(user.id);
      assert.equal(sentCodes.length, 1);
      await assert.rejects(
        () => sendEmailVerificationCode(user.id),
        (error: unknown) => error instanceof Error && error.message === "VERIFICATION_RESEND_COOLDOWN",
      );

      await assert.rejects(
        () => verifyEmailAddress(email, sentCodes[0] === "000000" ? "000001" : "000000"),
        (error: unknown) => error instanceof Error && error.message === "INVALID_VERIFICATION_CODE",
      );
      await verifyEmailAddress(email, sentCodes[0]);
      await assert.rejects(
        () => verifyEmailAddress(email, sentCodes[0]),
        (error: unknown) => error instanceof Error && error.message === "EMAIL_ALREADY_VERIFIED",
      );

      const verified = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { emailVerifiedAt: true, emailVerificationCodeHash: true },
      });
      assert.ok(verified.emailVerifiedAt);
      assert.equal(verified.emailVerificationCodeHash, null);

      await requestPasswordReset(email, AccountType.CUSTOMER);
      assert.equal(sentCodes.length, 2);
      await assert.rejects(
        () => completePasswordReset(email, sentCodes[1] === "000000" ? "000001" : "000000", "NewPassword456", AccountType.CUSTOMER),
        (error: unknown) => error instanceof Error && error.message === "PASSWORD_RESET_CODE_INVALID",
      );
      await completePasswordReset(email, sentCodes[1], "NewPassword456", AccountType.CUSTOMER);

      const updated = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { passwordHash: true, sessionVersion: true, passwordReset: { select: { id: true } } },
      });
      assert.equal(await bcrypt.compare("NewPassword456", updated.passwordHash), true);
      assert.equal(updated.sessionVersion, 1);
      assert.equal(updated.passwordReset, null);
    } finally {
      if (userId) {
        await prisma.passwordReset.deleteMany({ where: { userId } });
        await prisma.user.deleteMany({ where: { id: userId } });
      }
      globalThis.fetch = originalFetch;
      if (originalApiKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = originalApiKey;
      if (originalEmailFrom === undefined) delete process.env.EMAIL_FROM;
      else process.env.EMAIL_FROM = originalEmailFrom;
      if (originalOtpSecret === undefined) delete process.env.EMAIL_OTP_SECRET;
      else process.env.EMAIL_OTP_SECRET = originalOtpSecret;
      await prisma.$disconnect();
    }
  },
);
