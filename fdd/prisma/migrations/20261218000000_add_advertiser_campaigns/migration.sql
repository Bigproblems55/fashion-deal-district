CREATE TABLE "AdvertiserCampaign" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "tier" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "targetUrl" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdvertiserCampaign_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AdvertiserCampaign_userId_createdAt_idx" ON "AdvertiserCampaign"("userId", "createdAt");
CREATE UNIQUE INDEX "AdvertiserCampaign_userId_tier_key" ON "AdvertiserCampaign"("userId", "tier");
ALTER TABLE "AdvertiserCampaign" ADD CONSTRAINT "AdvertiserCampaign_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
