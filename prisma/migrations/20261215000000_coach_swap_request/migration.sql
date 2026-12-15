-- CreateEnum
CREATE TYPE "SwapStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "CoachSwapRequest" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "fromExercise" TEXT NOT NULL,
    "toExercise" TEXT NOT NULL,
    "reason" TEXT,
    "status" "SwapStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "CoachSwapRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachSwapRequest_linkId_status_idx" ON "CoachSwapRequest"("linkId", "status");

-- CreateIndex
CREATE INDEX "CoachSwapRequest_itemId_status_idx" ON "CoachSwapRequest"("itemId", "status");

-- AddForeignKey
ALTER TABLE "CoachSwapRequest" ADD CONSTRAINT "CoachSwapRequest_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachSwapRequest" ADD CONSTRAINT "CoachSwapRequest_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WorkoutItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

