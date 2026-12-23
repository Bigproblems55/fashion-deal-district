ALTER TABLE "User" ADD COLUMN "fulfillmentWebhookUrl" TEXT;
ALTER TABLE "User" ADD COLUMN "fulfillmentWebhookSecret" TEXT;
ALTER TABLE "User" ADD COLUMN "stripeConnectAccountId" TEXT;
ALTER TABLE "User" ADD COLUMN "paypalPayoutEmail" TEXT;
ALTER TABLE "Product" ADD COLUMN "sponsoredFrame" TEXT;
ALTER TABLE "Product" ADD COLUMN "diamondAdvertiserId" UUID;
ALTER TABLE "Product" ADD COLUMN "diamondShippingFee" DECIMAL(12,2);
CREATE INDEX "Product_diamondAdvertiserId_idx" ON "Product"("diamondAdvertiserId");

CREATE TABLE "DiamondProductSubmission" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "productId" UUID,
  "productName" TEXT NOT NULL,
  "requestedSlug" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "price" DECIMAL(12,2) NOT NULL,
  "inventory" INTEGER NOT NULL,
  "shippingFee" DECIMAL(12,2) NOT NULL,
  "description" TEXT NOT NULL,
  "specifications" JSONB NOT NULL,
  "frame" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "denialReason" TEXT,
  "reviewedAt" TIMESTAMP(6),
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DiamondProductSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DiamondProductSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DiamondProductSubmission_userId_key" ON "DiamondProductSubmission"("userId");
CREATE UNIQUE INDEX "DiamondProductSubmission_productId_key" ON "DiamondProductSubmission"("productId");
CREATE INDEX "DiamondProductSubmission_status_updatedAt_idx" ON "DiamondProductSubmission"("status", "updatedAt");
