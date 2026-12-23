ALTER TABLE "AdvertiserCampaign"
ADD COLUMN "status" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN "denialReason" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(6),
ADD COLUMN "updatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Campaigns that were already published before moderation existed stay live.
UPDATE "AdvertiserCampaign" SET "status" = 'approved';

CREATE INDEX "AdvertiserCampaign_status_createdAt_idx"
ON "AdvertiserCampaign"("status", "createdAt");
