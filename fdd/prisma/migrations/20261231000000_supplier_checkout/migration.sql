CREATE TABLE "WooProduct" (
  "productId" UUID PRIMARY KEY REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "shop" TEXT NOT NULL,
  "shippingCents" INTEGER NOT NULL CHECK ("shippingCents" >= 0)
);
CREATE TABLE "SupplierAllocation" (
  "orderId" UUID NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "channel" TEXT NOT NULL,
  "shop" TEXT NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  PRIMARY KEY ("orderId", "channel", "shop")
);
