ALTER TABLE "User" ADD COLUMN "newCustomerCouponEligible" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "Coupon" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "percentOff" INTEGER NOT NULL,
    "availableAt" TIMESTAMP(6) NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Coupon_percent_check" CHECK ("percentOff" BETWEEN 1 AND 100),
    CONSTRAINT "Coupon_dates_check" CHECK ("expiresAt" > "availableAt")
);

CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
CREATE INDEX "Coupon_availableAt_expiresAt_idx" ON "Coupon"("availableAt", "expiresAt");

ALTER TABLE "Order"
  ADD COLUMN "couponId" UUID,
  ADD COLUMN "couponCode" TEXT,
  ADD COLUMN "couponPercentOff" INTEGER,
  ADD COLUMN "couponDiscount" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE INDEX "Order_couponId_idx" ON "Order"("couponId");
ALTER TABLE "Order" ADD CONSTRAINT "Order_couponId_fkey"
  FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Coupon" ("id", "code", "percentOff", "availableAt", "expiresAt", "updatedAt")
VALUES ('00000000-0000-4000-8000-000000000015', 'NEW_CUSTOMER', 15, CURRENT_TIMESTAMP, '2099-12-31 23:59:59', CURRENT_TIMESTAMP);

UPDATE "User" u
SET "newCustomerCouponEligible" = false
WHERE EXISTS (
  SELECT 1 FROM "Order" o
  WHERE o."userId" = u."id" AND o."rewardPointsAwardedAt" IS NOT NULL
  AND (
    o."returnDeclinedAt" IS NOT NULL
    OR NOT EXISTS (
      SELECT 1 FROM "ReturnRequest" r
      WHERE r."orderId" = o."id" AND r."status" = 'CREDITED' AND r."refundSubtotal" >= o."itemsPrice"
    )
  )
);
