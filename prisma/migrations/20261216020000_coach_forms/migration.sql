-- CreateTable
CREATE TABLE "CoachForm" (
    "id" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "questions" JSONB NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachFormResponse" (
    "id" TEXT NOT NULL,
    "formId" TEXT,
    "linkId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "answers" JSONB,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "CoachFormResponse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachForm_coachId_archivedAt_idx" ON "CoachForm"("coachId", "archivedAt");

-- CreateIndex
CREATE INDEX "CoachFormResponse_linkId_sentAt_idx" ON "CoachFormResponse"("linkId", "sentAt");

-- AddForeignKey
ALTER TABLE "CoachForm" ADD CONSTRAINT "CoachForm_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachFormResponse" ADD CONSTRAINT "CoachFormResponse_formId_fkey" FOREIGN KEY ("formId") REFERENCES "CoachForm"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachFormResponse" ADD CONSTRAINT "CoachFormResponse_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

