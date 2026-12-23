ALTER TABLE "Order"
  ADD COLUMN "shipmentTracking" TEXT,
  ADD COLUMN "shippingExtendedAt" TIMESTAMP(3),
  ADD COLUMN "delayRefundRequestedAt" TIMESTAMP(3),
  ADD COLUMN "delayRefundedAt" TIMESTAMP(3);
