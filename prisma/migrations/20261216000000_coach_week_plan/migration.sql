-- CreateTable
CREATE TABLE "CoachWeekPlan" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "days" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "note" TEXT,
    "askedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "CoachWeekPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CoachWeekPlan_linkId_weekStart_key" ON "CoachWeekPlan"("linkId", "weekStart");

-- AddForeignKey
ALTER TABLE "CoachWeekPlan" ADD CONSTRAINT "CoachWeekPlan_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;
