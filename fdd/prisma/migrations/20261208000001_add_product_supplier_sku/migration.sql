ALTER TABLE "Product" ADD COLUMN "supplierSku" TEXT;

CREATE INDEX "Product_supplierSku_idx" ON "Product"("supplierSku");
