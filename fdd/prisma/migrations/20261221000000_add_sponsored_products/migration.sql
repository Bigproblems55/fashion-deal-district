CREATE TABLE "SponsoredProduct" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "tier" TEXT NOT NULL DEFAULT 'Platinum',
  "productName" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "targetUrl" TEXT NOT NULL,
  "frame" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "denialReason" TEXT,
  "reviewedAt" TIMESTAMP(6),
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SponsoredProduct_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SponsoredProduct_status_updatedAt_idx" ON "SponsoredProduct"("status", "updatedAt");
CREATE UNIQUE INDEX "SponsoredProduct_userId_tier_key" ON "SponsoredProduct"("userId", "tier");
ALTER TABLE "SponsoredProduct" ADD CONSTRAINT "SponsoredProduct_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
