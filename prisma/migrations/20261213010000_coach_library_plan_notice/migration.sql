-- Biblioteca do coach (programas-modelo por nível) e aviso do plano visto. Aditiva.
ALTER TABLE "FitnessProgram" ADD COLUMN "library" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "FitnessProgram" ADD COLUMN "level" TEXT;
ALTER TABLE "FitnessPrefs" ADD COLUMN "planNoticeAt" TIMESTAMP(3);
