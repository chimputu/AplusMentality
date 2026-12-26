-- AlterTable Assessment: Google Forms sync metadata
ALTER TABLE "Assessment" ADD COLUMN "googleFormId" TEXT;
ALTER TABLE "Assessment" ADD COLUMN "googleFormEditUrl" TEXT;
ALTER TABLE "Assessment" ADD COLUMN "googleFormPrefillEntryId" TEXT;
ALTER TABLE "Assessment" ADD COLUMN "googleFormLastSyncedAt" TIMESTAMP(3);

CREATE INDEX "Assessment_googleFormId_idx" ON "Assessment"("googleFormId");

-- AlterTable FormResponse: idempotent webhook upsert, MU grading, provisional & unmatched queue
ALTER TABLE "FormResponse" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "FormResponse" DROP CONSTRAINT IF EXISTS "FormResponse_userId_fkey";
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("clerkId") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FormResponse" ADD COLUMN "email" TEXT;
ALTER TABLE "FormResponse" ADD COLUMN "percentage" INTEGER;
ALTER TABLE "FormResponse" ADD COLUMN "passed" BOOLEAN;
ALTER TABLE "FormResponse" ADD COLUMN "gradeLetter" TEXT;
ALTER TABLE "FormResponse" ADD COLUMN "gradePoints" DOUBLE PRECISION;
ALTER TABLE "FormResponse" ADD COLUMN "graderVersion" TEXT;
ALTER TABLE "FormResponse" ADD COLUMN "hasManual" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "FormResponse" ADD COLUMN "matchReason" TEXT;
ALTER TABLE "FormResponse" ADD COLUMN "syncedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "FormResponse_responseId_key" ON "FormResponse"("responseId");
CREATE INDEX "FormResponse_assessmentId_status_idx" ON "FormResponse"("assessmentId", "status");
