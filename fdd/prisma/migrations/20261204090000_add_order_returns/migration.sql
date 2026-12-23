ALTER TABLE "User" ADD COLUMN "rewardPoints" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "accountCredit" DECIMAL(12,2) NOT NULL DEFAULT 0;

ALTER TABLE "Order"
ADD COLUMN "returnDeclinedAt" TIMESTAMP(6),
ADD COLUMN "rewardPointsAwardedAt" TIMESTAMP(6);

CREATE TABLE "ReturnRequest" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "orderId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "items" JSONB NOT NULL,
    "refundSubtotal" DECIMAL(12,2) NOT NULL,
    "shippingDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "trackingNumber" TEXT NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ReturnRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReturnRequest_orderId_key" ON "ReturnRequest"("orderId");
CREATE UNIQUE INDEX "ReturnRequest_trackingNumber_key" ON "ReturnRequest"("trackingNumber");
ALTER TABLE "ReturnRequest" ADD CONSTRAINT "ReturnRequest_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
