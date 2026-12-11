-- Módulo Coach, entrega 5: pedidos de IA do coach (quota e custo por coach, aprovação antes de chegar ao aluno).
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AiKind" ADD VALUE 'COACH_PROGRAM';
ALTER TYPE "AiKind" ADD VALUE 'COACH_WEEKLY';
ALTER TYPE "AiKind" ADD VALUE 'COACH_RETRO';
ALTER TYPE "AiKind" ADD VALUE 'COACH_MONTHLY';

-- AlterTable
ALTER TABLE "AiRequest" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "coachId" TEXT;

-- CreateIndex
CREATE INDEX "AiRequest_coachId_createdAt_idx" ON "AiRequest"("coachId", "createdAt");

