-- AlterTable
ALTER TABLE "CoachLink" ADD COLUMN     "privateNotes" TEXT;

-- AlterTable
ALTER TABLE "CoachProfile" ADD COLUMN     "alertDays" INTEGER,
ADD COLUMN     "alertDropPct" INTEGER;

-- CreateTable
CREATE TABLE "CoachReminder" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachComment" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "CoachComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CoachReminder_studentId_date_key" ON "CoachReminder"("studentId", "date");

-- CreateIndex
CREATE INDEX "CoachComment_sessionId_idx" ON "CoachComment"("sessionId");

-- CreateIndex
CREATE INDEX "CoachComment_linkId_createdAt_idx" ON "CoachComment"("linkId", "createdAt");

-- AddForeignKey
ALTER TABLE "CoachReminder" ADD CONSTRAINT "CoachReminder_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachComment" ADD CONSTRAINT "CoachComment_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachComment" ADD CONSTRAINT "CoachComment_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "FitnessSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

