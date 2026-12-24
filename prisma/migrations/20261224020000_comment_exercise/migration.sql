-- R55: conversa do treino — o comentário do coach pode ligar-se a um exercício da sessão.
ALTER TABLE "CoachComment" ADD COLUMN "exerciseId" TEXT;
ALTER TABLE "CoachComment" ADD CONSTRAINT "CoachComment_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
