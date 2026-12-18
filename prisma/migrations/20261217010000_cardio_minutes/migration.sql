-- Cardio contínuo em minutos: os itens que ficaram com o alvo por defeito antigo (3 × 30 s) passam a 1 × 20 min.
-- Só dados; os alvos que a pessoa já mudou ficam como estão.
UPDATE "WorkoutItem" AS wi
SET "targetSets" = 1, "targetSec" = 1200
FROM "Exercise" AS e
WHERE wi."exerciseId" = e.id
  AND e.category = 'cardio'
  AND e.measure = 'DURATION'
  AND wi."targetSec" = 30
  AND wi."targetSets" = 3;
