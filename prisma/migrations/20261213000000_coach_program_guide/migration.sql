-- Guia do programa em cartões e o porquê de cada exercício (só para o coach). Aditiva.
ALTER TABLE "FitnessProgram" ADD COLUMN "guide" JSONB;
ALTER TABLE "WorkoutItem" ADD COLUMN "coachWhy" TEXT;
