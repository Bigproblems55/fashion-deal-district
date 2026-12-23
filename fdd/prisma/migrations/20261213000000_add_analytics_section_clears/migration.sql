CREATE TABLE "AnalyticsSectionClear" (
    "section" TEXT NOT NULL,
    "clearedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsSectionClear_pkey" PRIMARY KEY ("section")
);
