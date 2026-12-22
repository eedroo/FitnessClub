-- R37: convite do admin para alguém se tornar coach (aditiva).
CREATE TABLE "CoachSignupInvite" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" TIMESTAMP(3),
    "usedById" TEXT,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "CoachSignupInvite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CoachSignupInvite_token_key" ON "CoachSignupInvite"("token");
CREATE INDEX "CoachSignupInvite_usedById_idx" ON "CoachSignupInvite"("usedById");

ALTER TABLE "CoachSignupInvite" ADD CONSTRAINT "CoachSignupInvite_usedById_fkey" FOREIGN KEY ("usedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
