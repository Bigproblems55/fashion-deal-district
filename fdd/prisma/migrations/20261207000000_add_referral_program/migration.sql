ALTER TABLE "User"
  ADD COLUMN "referralCode" TEXT,
  ADD COLUMN "referredById" UUID,
  ADD COLUMN "referralRewardAwardedAt" TIMESTAMP(6),
  ADD COLUMN "referralQualifiedOrderId" UUID;

UPDATE "User"
SET "referralCode" = upper(substr(replace("id"::text, '-', ''), 1, 12));

ALTER TABLE "User" ALTER COLUMN "referralCode" SET NOT NULL;
ALTER TABLE "User" ALTER COLUMN "referralCode" SET DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");
CREATE UNIQUE INDEX "User_referralQualifiedOrderId_key" ON "User"("referralQualifiedOrderId");
CREATE INDEX "User_referredById_idx" ON "User"("referredById");

ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey"
  FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "User" ADD CONSTRAINT "User_referralQualifiedOrderId_fkey"
  FOREIGN KEY ("referralQualifiedOrderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order"
  ADD COLUMN "accountCreditDiscount" DECIMAL(12,2) NOT NULL DEFAULT 0;
