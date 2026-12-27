-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'CARRIED', 'COMPLETED', 'DROPPED');

-- AlterTable Enrollment: carried-course support & provenance
ALTER TABLE "Enrollment"
  ADD COLUMN "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "enrolledBy" TEXT;

CREATE INDEX "Enrollment_userId_status_idx" ON "Enrollment"("userId", "status");

-- CreateTable RetakeWindow: group retake windows for assessments
CREATE TABLE "RetakeWindow" (
  "id" TEXT NOT NULL,
  "assessmentId" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT 'Retake window',
  "openAt" TIMESTAMP(3) NOT NULL,
  "closeAt" TIMESTAMP(3) NOT NULL,
  "extraAttempts" INTEGER NOT NULL DEFAULT 1,
  "studentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "appliesToCarried" BOOLEAN NOT NULL DEFAULT false,
  "reason" TEXT,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RetakeWindow_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RetakeWindow_assessmentId_openAt_closeAt_idx" ON "RetakeWindow"("assessmentId", "openAt", "closeAt");

ALTER TABLE "RetakeWindow"
  ADD CONSTRAINT "RetakeWindow_assessmentId_fkey"
  FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
