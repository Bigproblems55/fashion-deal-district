CREATE TABLE "ContactFeedback" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "reason" TEXT,
  "rating" INTEGER NOT NULL,
  "message" TEXT NOT NULL,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactFeedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ContactFeedback_userId_idx" ON "ContactFeedback"("userId");
CREATE INDEX "ContactFeedback_createdAt_idx" ON "ContactFeedback"("createdAt");
ALTER TABLE "ContactFeedback" ADD CONSTRAINT "ContactFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
