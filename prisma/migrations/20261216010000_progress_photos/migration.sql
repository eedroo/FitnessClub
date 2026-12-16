-- AlterEnum
ALTER TYPE "MediaKind" ADD VALUE 'PROGRESS';

-- AlterTable
ALTER TABLE "BodyWeightEntry" ADD COLUMN "photoId" TEXT;

-- AlterTable
ALTER TABLE "CoachLink" ADD COLUMN "photoRequestedAt" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "BodyWeightEntry" ADD CONSTRAINT "BodyWeightEntry_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
