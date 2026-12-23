ALTER TABLE "User"
  ADD COLUMN "showViewedProducts" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "ProductView" (
  "userId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "viewCount" INTEGER NOT NULL DEFAULT 1,
  "firstViewedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastViewedAt" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "ProductView_pkey" PRIMARY KEY ("userId", "productId")
);

CREATE INDEX "ProductView_userId_viewCount_idx" ON "ProductView"("userId", "viewCount");
CREATE INDEX "ProductView_productId_idx" ON "ProductView"("productId");

ALTER TABLE "ProductView" ADD CONSTRAINT "ProductView_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductView" ADD CONSTRAINT "ProductView_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
