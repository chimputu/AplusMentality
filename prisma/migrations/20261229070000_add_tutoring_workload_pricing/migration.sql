-- CreateEnum
CREATE TYPE "TutoringWorkloadLevel" AS ENUM ('STANDARD', 'HEAVY', 'VERY_HEAVY');

-- AlterTable
ALTER TABLE "Course" ADD COLUMN "tutoringWorkloadLevel" "TutoringWorkloadLevel";

-- AlterTable
ALTER TABLE "TutorRequest"
  ADD COLUMN "deliveryMode" TEXT NOT NULL DEFAULT 'ONLINE',
  ADD COLUMN "workloadLevel" "TutoringWorkloadLevel",
  ADD COLUMN "priceConfirmed" BOOLEAN NOT NULL DEFAULT false;
