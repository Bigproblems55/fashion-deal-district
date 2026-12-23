CREATE TABLE "AdvertiserProductAddonSubmission" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "purchaseId" UUID NOT NULL,
  "productId" UUID,
  "tier" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "productName" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "targetUrl" TEXT,
  "requestedSlug" TEXT,
  "price" DECIMAL(12,2),
  "inventory" INTEGER,
  "shippingFee" DECIMAL(12,2),
  "description" TEXT,
  "specifications" JSONB,
  "frame" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "denialReason" TEXT,
  "reviewedAt" TIMESTAMP(6),
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdvertiserProductAddonSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdvertiserProductAddonSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AdvertiserProductAddonSubmission_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "AdvertiserProductAddonPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AdvertiserProductAddonSubmission_productId_key" ON "AdvertiserProductAddonSubmission"("productId");
CREATE INDEX "AdvertiserProductAddonSubmission_userId_status_createdAt_idx" ON "AdvertiserProductAddonSubmission"("userId", "status", "createdAt");
CREATE INDEX "AdvertiserProductAddonSubmission_status_updatedAt_idx" ON "AdvertiserProductAddonSubmission"("status", "updatedAt");
