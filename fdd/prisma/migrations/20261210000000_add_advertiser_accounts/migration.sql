ALTER TABLE "User"
ADD COLUMN "username" TEXT,
ADD COLUMN "phone" TEXT,
ADD COLUMN "company" TEXT,
ADD COLUMN "advertisingBudget" DECIMAL(12,2);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
