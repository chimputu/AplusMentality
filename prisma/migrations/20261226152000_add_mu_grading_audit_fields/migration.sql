-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN "passMarkOverride" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Assessment" ADD COLUMN "allowPartialSubmission" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN "isRequired" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "AssessmentAttempt" ADD COLUMN "gradeLetter" TEXT;
ALTER TABLE "AssessmentAttempt" ADD COLUMN "gradePoints" DOUBLE PRECISION;
ALTER TABLE "AssessmentAttempt" ADD COLUMN "graderVersion" TEXT;
