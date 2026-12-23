ALTER TABLE "AdvertiserCampaign"
ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'primary';

DROP INDEX "AdvertiserCampaign_userId_tier_key";

CREATE UNIQUE INDEX "AdvertiserCampaign_userId_tier_placement_key"
ON "AdvertiserCampaign"("userId", "tier", "placement");
