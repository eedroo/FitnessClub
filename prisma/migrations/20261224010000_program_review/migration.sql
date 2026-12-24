-- R54: prazo de revisão do programa enviado pelo coach (opcional; os programas já enviados ficam sem prazo).
ALTER TABLE "FitnessProgram" ADD COLUMN "reviewAt" DATE;
ALTER TABLE "FitnessProgram" ADD COLUMN "reviewNotifiedAt" TIMESTAMP(3);
CREATE INDEX "FitnessProgram_reviewAt_idx" ON "FitnessProgram"("reviewAt");
