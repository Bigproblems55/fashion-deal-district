ALTER TABLE "Product" ADD COLUMN "brandPrice" DECIMAL(12, 2);

CREATE TABLE "CatalogPricing" (
    "id" INTEGER NOT NULL,
    "useBrandPrice" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "CatalogPricing_pkey" PRIMARY KEY ("id")
);
