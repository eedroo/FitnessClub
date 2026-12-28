-- R68: o convite para coach dá também o Premium da conta. Quem já entrou por convite e tem o plano pago de coach
-- recebe-o agora, menos quem já teve um Premium à mão (aí vale o que o admin decidiu).
INSERT INTO "ProGrant" ("id", "userId", "source", "startsAt", "note", "createdAt")
SELECT 'inv_' || c."userId", c."userId", 'MANUAL', CURRENT_TIMESTAMP, 'Convite para coach', CURRENT_TIMESTAMP
FROM "CoachProfile" c
WHERE c."paid"
  AND EXISTS (SELECT 1 FROM "CoachSignupInvite" i WHERE i."usedById" = c."userId")
  AND NOT EXISTS (SELECT 1 FROM "ProGrant" g WHERE g."userId" = c."userId" AND g."source" = 'MANUAL');

UPDATE "User" u
SET "plan" = 'PREMIUM', "planSource" = 'MANUAL', "planSince" = CURRENT_TIMESTAMP, "planExpiresAt" = NULL, "premiumRequestedAt" = NULL
WHERE EXISTS (SELECT 1 FROM "ProGrant" g WHERE g."id" = 'inv_' || u."id");

-- Os pedidos destes coaches ficam respondidos.
UPDATE "CoachProfile" c
SET "paidRequestedAt" = NULL
WHERE EXISTS (SELECT 1 FROM "ProGrant" g WHERE g."id" = 'inv_' || c."userId");
