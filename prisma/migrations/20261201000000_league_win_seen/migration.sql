-- Vitória no ranking já celebrada (o pop-up aparece uma vez a quem ficou no pódio).
ALTER TABLE "LeagueResult" ADD COLUMN "seenAt" TIMESTAMP(3);
