-- Nível e XP guardados (aditiva).
CREATE TABLE "UserGame" (
    "userId" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB NOT NULL,
    "badges" JSONB NOT NULL,
    "weekStart" DATE NOT NULL,
    "dirty" BOOLEAN NOT NULL DEFAULT false,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserGame_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "UserGame" ADD CONSTRAINT "UserGame_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
