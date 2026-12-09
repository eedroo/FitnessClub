-- Parabéns de amigos por um treino (um por amigo e por treino; dá XP a quem treinou).
CREATE TABLE "Cheer" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "Cheer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Cheer_fromUserId_sessionId_key" ON "Cheer"("fromUserId", "sessionId");
CREATE INDEX "Cheer_toUserId_seenAt_idx" ON "Cheer"("toUserId", "seenAt");
CREATE INDEX "Cheer_sessionId_idx" ON "Cheer"("sessionId");

ALTER TABLE "Cheer" ADD CONSTRAINT "Cheer_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cheer" ADD CONSTRAINT "Cheer_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cheer" ADD CONSTRAINT "Cheer_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "FitnessSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
