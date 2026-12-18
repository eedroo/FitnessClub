-- CreateEnum
CREATE TYPE "BodySex" AS ENUM ('FEMALE', 'MALE');

-- AlterTable
ALTER TABLE "CoachAnamnesis" ADD COLUMN     "beforeFrontId" TEXT,
ADD COLUMN     "beforeSideId" TEXT,
ADD COLUMN     "birthYear" INTEGER,
ADD COLUMN     "heightCm" INTEGER,
ADD COLUMN     "sex" "BodySex";

-- CreateIndex
CREATE UNIQUE INDEX "CoachAnamnesis_beforeFrontId_key" ON "CoachAnamnesis"("beforeFrontId");

-- CreateIndex
CREATE UNIQUE INDEX "CoachAnamnesis_beforeSideId_key" ON "CoachAnamnesis"("beforeSideId");

-- AddForeignKey
ALTER TABLE "CoachAnamnesis" ADD CONSTRAINT "CoachAnamnesis_beforeFrontId_fkey" FOREIGN KEY ("beforeFrontId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachAnamnesis" ADD CONSTRAINT "CoachAnamnesis_beforeSideId_fkey" FOREIGN KEY ("beforeSideId") REFERENCES "MediaFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

