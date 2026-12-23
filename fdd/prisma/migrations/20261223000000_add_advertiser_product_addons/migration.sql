CREATE TABLE "AdvertiserProductAddonPurchase" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "tier" TEXT NOT NULL,
  "slugQuantity" INTEGER NOT NULL DEFAULT 0,
  "clickThroughQuantity" INTEGER NOT NULL DEFAULT 0,
  "remainingSlugQuantity" INTEGER NOT NULL DEFAULT 0,
  "remainingClickThroughQuantity" INTEGER NOT NULL DEFAULT 0,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "provider" TEXT NOT NULL,
  "providerPaymentId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "paidAt" TIMESTAMP(6),
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdvertiserProductAddonPurchase_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdvertiserProductAddonPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "AdvertiserProductAddonPurchase_providerPaymentId_key" ON "AdvertiserProductAddonPurchase"("providerPaymentId");
CREATE INDEX "AdvertiserProductAddonPurchase_userId_status_createdAt_idx" ON "AdvertiserProductAddonPurchase"("userId", "status", "createdAt");
