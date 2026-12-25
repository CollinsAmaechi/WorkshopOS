CREATE TYPE "AccountType" AS ENUM ('STAFF', 'CUSTOMER');

ALTER TABLE "User"
ADD COLUMN "accountType" "AccountType" NOT NULL DEFAULT 'STAFF';

CREATE INDEX "User_accountType_idx" ON "User"("accountType");
