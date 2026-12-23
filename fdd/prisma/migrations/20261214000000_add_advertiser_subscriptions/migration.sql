CREATE TABLE "AdvertiserSubscription" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "tier" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "providerPaymentId" TEXT,
    "startsAt" TIMESTAMP(6),
    "endsAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvertiserSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdvertiserSubscription_providerPaymentId_key" ON "AdvertiserSubscription"("providerPaymentId");
CREATE INDEX "AdvertiserSubscription_userId_status_endsAt_idx" ON "AdvertiserSubscription"("userId", "status", "endsAt");
ALTER TABLE "AdvertiserSubscription" ADD CONSTRAINT "AdvertiserSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
