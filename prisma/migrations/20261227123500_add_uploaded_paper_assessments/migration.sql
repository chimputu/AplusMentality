-- AlterEnum
ALTER TYPE "AssessmentMode" ADD VALUE IF NOT EXISTS 'UPLOADED_PAPER';

-- AlterTable
ALTER TABLE "Assessment"
  ADD COLUMN IF NOT EXISTS "paperObjectKey" TEXT,
  ADD COLUMN IF NOT EXISTS "paperFileName" TEXT,
  ADD COLUMN IF NOT EXISTS "paperMimeType" TEXT,
  ADD COLUMN IF NOT EXISTS "paperSizeBytes" INTEGER,
  ADD COLUMN IF NOT EXISTS "allowedFileTypes" TEXT[] NOT NULL DEFAULT ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::TEXT[],
  ADD COLUMN IF NOT EXISTS "maxFileSizeMb" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE IF NOT EXISTS "PaperSubmission" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "score" DOUBLE PRECISION,
    "total" DOUBLE PRECISION,
    "percentage" DOUBLE PRECISION,
    "passed" BOOLEAN,
    "gradeLetter" TEXT,
    "gradePoints" DOUBLE PRECISION,
    "feedback" TEXT,
    "markedBy" TEXT,
    "markedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaperSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PaperSubmissionFile" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "scanState" TEXT NOT NULL DEFAULT 'PENDING',
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaperSubmissionFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaperSubmission_assessmentId_userId_attemptNumber_idx" ON "PaperSubmission"("assessmentId", "userId", "attemptNumber");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaperSubmission_assessmentId_status_idx" ON "PaperSubmission"("assessmentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PaperSubmissionFile_objectKey_key" ON "PaperSubmissionFile"("objectKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PaperSubmissionFile_submissionId_idx" ON "PaperSubmissionFile"("submissionId");

-- AddForeignKey
ALTER TABLE "PaperSubmission"
  ADD CONSTRAINT "PaperSubmission_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaperSubmission"
  ADD CONSTRAINT "PaperSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaperSubmissionFile"
  ADD CONSTRAINT "PaperSubmissionFile_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PaperSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
