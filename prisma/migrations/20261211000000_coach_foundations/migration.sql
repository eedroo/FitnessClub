-- Módulo Coach, entrega 1 (fundações). Só aditiva: nada é apagado.
-- CreateEnum
CREATE TYPE "ProGrantSource" AS ENUM ('SUBSCRIPTION', 'COACH_LINK', 'FOUNDER', 'MANUAL');

-- CreateEnum
CREATE TYPE "CoachStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CoachCountry" AS ENUM ('PT', 'BR');

-- CreateEnum
CREATE TYPE "CoachLinkStatus" AS ENUM ('INVITED', 'ACTIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "LinkEndedBy" AS ENUM ('COACH', 'STUDENT', 'SYSTEM');

-- AlterTable
ALTER TABLE "FitnessPrefs" ADD COLUMN     "muteCoachReminders" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "FitnessProgram" ADD COLUMN     "authorId" TEXT,
ADD COLUMN     "coachDraft" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "coachLinkId" TEXT,
ADD COLUMN     "ownerCanEdit" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" "ProGrantSource" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "linkId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachProfile" (
    "userId" TEXT NOT NULL,
    "country" "CoachCountry",
    "bio" TEXT,
    "status" "CoachStatus" NOT NULL DEFAULT 'PENDING',
    "rejectReason" TEXT,
    "documentUrl" TEXT,
    "documentName" TEXT,
    "documentType" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "seats" INTEGER NOT NULL DEFAULT 3,
    "beta" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "CoachInvite" (
    "id" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachLink" (
    "id" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "inviteId" TEXT,
    "status" "CoachLinkStatus" NOT NULL DEFAULT 'INVITED',
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endedBy" "LinkEndedBy",
    "consentAt" TIMESTAMP(3),
    "consentVersion" TEXT,
    "plannedDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProGrant_userId_idx" ON "ProGrant"("userId");

-- CreateIndex
CREATE INDEX "ProGrant_linkId_idx" ON "ProGrant"("linkId");

-- CreateIndex
CREATE UNIQUE INDEX "CoachInvite_code_key" ON "CoachInvite"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CoachInvite_token_key" ON "CoachInvite"("token");

-- CreateIndex
CREATE INDEX "CoachInvite_coachId_idx" ON "CoachInvite"("coachId");

-- CreateIndex
CREATE INDEX "CoachLink_coachId_status_idx" ON "CoachLink"("coachId", "status");

-- CreateIndex
CREATE INDEX "CoachLink_studentId_status_idx" ON "CoachLink"("studentId", "status");

-- AddForeignKey
ALTER TABLE "ProGrant" ADD CONSTRAINT "ProGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachProfile" ADD CONSTRAINT "CoachProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachInvite" ADD CONSTRAINT "CoachInvite_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachLink" ADD CONSTRAINT "CoachLink_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachLink" ADD CONSTRAINT "CoachLink_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachLink" ADD CONSTRAINT "CoachLink_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "CoachInvite"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Um aluno tem no máximo um vínculo ativo.
CREATE UNIQUE INDEX "CoachLink_one_active_per_student" ON "CoachLink"("studentId") WHERE "status" = 'ACTIVE';

-- Programas existentes: autor = dono = a própria pessoa, editável.
UPDATE "FitnessProgram" SET "authorId" = "userId" WHERE "authorId" IS NULL;

-- Premium manual atual → «liberação manual» na camada de direitos (o fim, se houver, mantém-se).
INSERT INTO "ProGrant" ("id", "userId", "source", "startsAt", "endsAt", "note", "createdAt")
SELECT 'mig_' || "id", "id", 'MANUAL', COALESCE("planSince", CURRENT_TIMESTAMP), "planExpiresAt",
       'Migrado do Premium ' || COALESCE("planSource"::text, 'MANUAL'), CURRENT_TIMESTAMP
FROM "User"
WHERE "plan" = 'PREMIUM' AND ("planExpiresAt" IS NULL OR "planExpiresAt" > CURRENT_TIMESTAMP);

-- IA de utilizador desligada para todos (o código fica; o admin volta a ligar no interruptor «ai»).
INSERT INTO "FeatureFlag" ("key", "rollout", "updatedAt") VALUES ('ai', 'HIDDEN', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "rollout" = 'HIDDEN', "updatedAt" = CURRENT_TIMESTAMP;

-- Módulo Coach: começa escondido (HIDDEN = escondido, PREMIUM = beta, ALL = todos).
INSERT INTO "FeatureFlag" ("key", "rollout", "updatedAt") VALUES ('coach', 'HIDDEN', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
