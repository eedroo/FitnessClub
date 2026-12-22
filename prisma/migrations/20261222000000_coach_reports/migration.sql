-- R34: relatórios enviados ao aluno (escritos pelo coach ou aprovados da IA) e respostas a comentários de treino no chat.
CREATE TYPE "CoachReportKind" AS ENUM ('WEEKLY', 'MONTHLY');

ALTER TABLE "CoachMessage" ADD COLUMN "commentId" TEXT;

CREATE TABLE "CoachReport" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "kind" "CoachReportKind" NOT NULL,
    "periodStart" DATE NOT NULL,
    "text" TEXT NOT NULL,
    "focus" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "byAi" BOOLEAN NOT NULL DEFAULT false,
    "aiRequestId" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),
    CONSTRAINT "CoachReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CoachReport_aiRequestId_key" ON "CoachReport"("aiRequestId");
CREATE INDEX "CoachReport_studentId_sentAt_idx" ON "CoachReport"("studentId", "sentAt");
CREATE UNIQUE INDEX "CoachReport_linkId_kind_periodStart_key" ON "CoachReport"("linkId", "kind", "periodStart");

ALTER TABLE "CoachReport" ADD CONSTRAINT "CoachReport_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "CoachComment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Os relatórios da semana já aprovados passam para «Os meus relatórios» (já vistos: o aluno já os recebeu).
INSERT INTO "CoachReport" ("id", "linkId", "studentId", "kind", "periodStart", "text", "byAi", "aiRequestId", "sentAt", "seenAt")
SELECT 'rep' || substr(md5(a."id"), 1, 22), l."id", a."userId", 'WEEKLY', a."weekStart", a."result"->>'message', true, a."id", a."approvedAt", a."approvedAt"
FROM "AiRequest" a
JOIN LATERAL (
    SELECT c."id" FROM "CoachLink" c WHERE c."coachId" = a."coachId" AND c."studentId" = a."userId" ORDER BY c."createdAt" DESC LIMIT 1
) l ON true
WHERE a."kind" = 'COACH_RETRO' AND a."approvedAt" IS NOT NULL AND a."weekStart" IS NOT NULL AND a."result"->>'message' IS NOT NULL
ON CONFLICT DO NOTHING;
