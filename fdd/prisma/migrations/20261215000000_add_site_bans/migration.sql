ALTER TABLE "User"
ADD COLUMN "bannedAt" TIMESTAMP(6),
ADD COLUMN "banReason" TEXT;

CREATE TABLE "IpBan" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ipAddress" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IpBan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IpBan_ipAddress_key" ON "IpBan"("ipAddress");
CREATE INDEX "IpBan_createdAt_idx" ON "IpBan"("createdAt");
