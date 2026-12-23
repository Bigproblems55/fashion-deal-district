ALTER TABLE "Product"
ADD COLUMN "color" TEXT NOT NULL DEFAULT 'Unspecified',
ADD COLUMN "style" TEXT NOT NULL DEFAULT 'Unspecified',
ADD COLUMN "gender" TEXT NOT NULL DEFAULT 'Unisex';

CREATE INDEX "Product_color_idx" ON "Product"("color");
CREATE INDEX "Product_style_idx" ON "Product"("style");
CREATE INDEX "Product_gender_idx" ON "Product"("gender");
