-- R67: nome no convite para coach, pedido do plano pago e guia do modo coach por ecrã (aditiva).
ALTER TABLE "CoachSignupInvite" ADD COLUMN "inviteeName" TEXT;
ALTER TABLE "CoachProfile" ADD COLUMN "paidRequestedAt" TIMESTAMP(3);
ALTER TABLE "FitnessPrefs" ADD COLUMN "coachToursSeen" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Quem já era coach conhece a área: o guia é só para quem chega a partir de agora.
UPDATE "FitnessPrefs" SET "coachToursSeen" = ARRAY['today', 'students', 'programs', 'inbox', 'me']
WHERE "userId" IN (SELECT "userId" FROM "CoachProfile");
