-- CreateTable
CREATE TABLE "RaceListing" (
    "id" TEXT NOT NULL,
    "series" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT,
    "status" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RaceListing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RaceListing_startDate_idx" ON "RaceListing"("startDate");
