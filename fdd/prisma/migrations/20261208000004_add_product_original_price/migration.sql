ALTER TABLE "Product" ADD COLUMN "originalPrice" DECIMAL(12, 2);

UPDATE "Product" SET "originalPrice" = "price" WHERE "originalPrice" IS NULL;

ALTER TABLE "Product" ALTER COLUMN "originalPrice" SET NOT NULL;
