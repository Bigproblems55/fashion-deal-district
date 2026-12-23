ALTER TABLE "Product" ADD COLUMN "seoTitle" TEXT, ADD COLUMN "seoDescription" TEXT;

CREATE TABLE "SeoSettings" (
  "id" INTEGER PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "keywords" TEXT NOT NULL,
  "image" TEXT NOT NULL,
  "google" TEXT NOT NULL,
  "bing" TEXT NOT NULL
);
