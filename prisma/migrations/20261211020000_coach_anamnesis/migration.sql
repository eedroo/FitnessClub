-- Módulo Coach, entrega 4: anamnese (secção de saúde, só para o coach).
-- CreateEnum
CREATE TYPE "MedicalClearance" AS ENUM ('YES', 'NO', 'UNKNOWN');

-- CreateTable
CREATE TABLE "CoachAnamnesis" (
    "userId" TEXT NOT NULL,
    "injuries" TEXT,
    "limitations" TEXT,
    "conditions" TEXT,
    "clearance" "MedicalClearance",
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "updateRequestedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachAnamnesis_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "CoachAnamnesis" ADD CONSTRAINT "CoachAnamnesis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

