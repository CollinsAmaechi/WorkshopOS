ALTER TABLE "User"
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "emailVerificationCodeHash" TEXT,
  ADD COLUMN "emailVerificationCodeExpiresAt" TIMESTAMP(3),
  ADD COLUMN "emailVerificationCodeSentAt" TIMESTAMP(3),
  ADD COLUMN "emailVerificationAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Existing accounts predate email verification and retain their existing sign-in access.
UPDATE "User" SET "emailVerifiedAt" = CURRENT_TIMESTAMP WHERE "emailVerifiedAt" IS NULL;
