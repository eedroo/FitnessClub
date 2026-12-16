-- AlterEnum
ALTER TYPE "AiKind" ADD VALUE 'COACH_COMMENT';

-- AlterTable
ALTER TABLE "CoachProfile" ADD COLUMN     "pro" BOOLEAN NOT NULL DEFAULT false;

