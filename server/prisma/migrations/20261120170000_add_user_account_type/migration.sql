-- Separate staff and customer account identities.
CREATE TYPE "AccountType" AS ENUM ('STAFF', 'CUSTOMER');

ALTER TABLE "User"
ADD COLUMN "accountType" "AccountType" NOT NULL DEFAULT 'STAFF';

-- Safely classify existing linked customer-only accounts.
-- Existing staff users (members or workshop owners) remain STAFF.
UPDATE "User" AS u
SET "accountType" = 'CUSTOMER'
WHERE EXISTS (
  SELECT 1
  FROM "Customer" AS c
  WHERE c."userId" = u."id"
)
AND NOT EXISTS (
  SELECT 1
  FROM "WorkshopMembership" AS wm
  WHERE wm."userId" = u."id"
)
AND NOT EXISTS (
  SELECT 1
  FROM "Workshop" AS w
  WHERE w."ownerId" = u."id"
);
