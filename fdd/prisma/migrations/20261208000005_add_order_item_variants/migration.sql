ALTER TABLE "OrderItem"
ADD COLUMN "id" UUID DEFAULT gen_random_uuid(),
ADD COLUMN "styleNumber" INTEGER,
ADD COLUMN "color" TEXT;

ALTER TABLE "OrderItem" DROP CONSTRAINT "orderitems_orderId_productId_pk";
ALTER TABLE "OrderItem" ALTER COLUMN "id" SET NOT NULL;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id");
CREATE INDEX "OrderItem_orderId_productId_idx" ON "OrderItem"("orderId", "productId");
