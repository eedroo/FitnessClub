-- R56: Por tratar (anamnese vista pelo coach) e Avisos do coach.
ALTER TABLE "CoachLink" ADD COLUMN "anamnesisSeenAt" TIMESTAMP(3);

CREATE TABLE "CoachNotice" (
    "id" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "linkId" TEXT,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),
    CONSTRAINT "CoachNotice_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CoachNotice_coachId_createdAt_idx" ON "CoachNotice"("coachId", "createdAt");
ALTER TABLE "CoachNotice" ADD CONSTRAINT "CoachNotice_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CoachNotice" ADD CONSTRAINT "CoachNotice_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
