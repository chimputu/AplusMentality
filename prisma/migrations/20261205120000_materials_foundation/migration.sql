CREATE TYPE "MaterialType" AS ENUM (
  'PAST_PAPER',
  'NOTES',
  'LECTURE_SLIDES',
  'VIDEO',
  'AUDIO',
  'IMAGE',
  'DOCUMENT',
  'EXTERNAL_LINK',
  'OTHER'
);

CREATE TYPE "MaterialStatus" AS ENUM (
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'REJECTED',
  'UNPUBLISHED',
  'ARCHIVED'
);

CREATE TYPE "MaterialVisibility" AS ENUM (
  'PUBLIC',
  'INSTITUTION',
  'COURSE',
  'SELECTED_STUDENTS',
  'PRIVATE'
);

CREATE TYPE "MaterialFileState" AS ENUM (
  'QUARANTINED',
  'SCANNING',
  'CLEAN',
  'INFECTED',
  'ERROR'
);

CREATE TYPE "MaterialUploadState" AS ENUM (
  'INITIATED',
  'COMPLETED',
  'ABORTED'
);

CREATE TYPE "MaterialReportStatus" AS ENUM (
  'OPEN',
  'REVIEWED',
  'DISMISSED',
  'ACTIONED'
);

CREATE TABLE "Material" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "description" VARCHAR(2000),
  "type" "MaterialType" NOT NULL,
  "status" "MaterialStatus" NOT NULL DEFAULT 'DRAFT',
  "visibility" "MaterialVisibility" NOT NULL DEFAULT 'PRIVATE',
  "uploaderId" TEXT,
  "institutionId" TEXT,
  "programmeId" TEXT,
  "courseId" TEXT,
  "year" INTEGER,
  "week" INTEGER,
  "externalUrl" VARCHAR(2048),
  "rightsToShare" BOOLEAN NOT NULL DEFAULT false,
  "rejectionReason" VARCHAR(1000),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialFile" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "institutionId" TEXT,
  "version" INTEGER NOT NULL,
  "objectKey" TEXT NOT NULL,
  "multipartUploadId" TEXT,
  "originalName" VARCHAR(255) NOT NULL,
  "mimeType" VARCHAR(127) NOT NULL,
  "sizeBytes" BIGINT NOT NULL,
  "sha256" VARCHAR(64),
  "fileState" "MaterialFileState" NOT NULL DEFAULT 'QUARANTINED',
  "uploadState" "MaterialUploadState" NOT NULL DEFAULT 'INITIATED',
  "scanProvider" VARCHAR(64),
  "scanResultId" VARCHAR(128),
  "scanCompletedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MaterialFile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Tag" (
  "id" TEXT NOT NULL,
  "name" VARCHAR(48) NOT NULL,
  "normalized" VARCHAR(48) NOT NULL,
  "institutionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialTag" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  "institutionId" TEXT,

  CONSTRAINT "MaterialTag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialSelectedStudent" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "institutionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MaterialSelectedStudent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialReport" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "institutionId" TEXT,
  "reason" VARCHAR(80) NOT NULL,
  "details" VARCHAR(1000),
  "status" "MaterialReportStatus" NOT NULL DEFAULT 'OPEN',
  "reviewerId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MaterialReport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialBookmark" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "institutionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MaterialBookmark_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialProgress" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "institutionId" TEXT,
  "pageNumber" INTEGER,
  "positionSeconds" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "MaterialProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialDownloadStat" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "institutionId" TEXT,
  "day" DATE NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "MaterialDownloadStat_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialQuotaPolicy" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT,
  "role" "Role" NOT NULL,
  "maxFileBytes" BIGINT NOT NULL,
  "maxDailyBytes" BIGINT NOT NULL,
  "maxDailyFiles" INTEGER NOT NULL,
  "maxStorageBytes" BIGINT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "MaterialQuotaPolicy_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MaterialFile_objectKey_key" ON "MaterialFile"("objectKey");
CREATE UNIQUE INDEX "MaterialFile_scanResultId_key" ON "MaterialFile"("scanResultId");
CREATE UNIQUE INDEX "MaterialFile_materialId_version_key" ON "MaterialFile"("materialId", "version");
CREATE INDEX "Material_institutionId_status_visibility_courseId_type_createdAt_idx" ON "Material"("institutionId", "status", "visibility", "courseId", "type", "createdAt");
CREATE INDEX "Material_uploaderId_status_createdAt_idx" ON "Material"("uploaderId", "status", "createdAt");
CREATE INDEX "Material_deletedAt_idx" ON "Material"("deletedAt");
CREATE INDEX "MaterialFile_institutionId_sha256_idx" ON "MaterialFile"("institutionId", "sha256");
CREATE INDEX "MaterialFile_materialId_fileState_uploadState_idx" ON "MaterialFile"("materialId", "fileState", "uploadState");
CREATE INDEX "MaterialFile_createdById_createdAt_idx" ON "MaterialFile"("createdById", "createdAt");
CREATE INDEX "MaterialFile_expiresAt_idx" ON "MaterialFile"("expiresAt");
CREATE UNIQUE INDEX "Tag_institutionId_normalized_key" ON "Tag"("institutionId", "normalized");
CREATE INDEX "Tag_institutionId_name_idx" ON "Tag"("institutionId", "name");
CREATE UNIQUE INDEX "MaterialTag_materialId_tagId_key" ON "MaterialTag"("materialId", "tagId");
CREATE INDEX "MaterialTag_institutionId_materialId_idx" ON "MaterialTag"("institutionId", "materialId");
CREATE UNIQUE INDEX "MaterialSelectedStudent_materialId_studentId_key" ON "MaterialSelectedStudent"("materialId", "studentId");
CREATE INDEX "MaterialSelectedStudent_institutionId_studentId_idx" ON "MaterialSelectedStudent"("institutionId", "studentId");
CREATE INDEX "MaterialReport_institutionId_status_createdAt_idx" ON "MaterialReport"("institutionId", "status", "createdAt");
CREATE INDEX "MaterialReport_materialId_status_idx" ON "MaterialReport"("materialId", "status");
CREATE INDEX "MaterialReport_reporterId_createdAt_idx" ON "MaterialReport"("reporterId", "createdAt");
CREATE UNIQUE INDEX "MaterialBookmark_materialId_userId_key" ON "MaterialBookmark"("materialId", "userId");
CREATE INDEX "MaterialBookmark_institutionId_userId_createdAt_idx" ON "MaterialBookmark"("institutionId", "userId", "createdAt");
CREATE UNIQUE INDEX "MaterialProgress_materialId_userId_key" ON "MaterialProgress"("materialId", "userId");
CREATE INDEX "MaterialProgress_institutionId_userId_updatedAt_idx" ON "MaterialProgress"("institutionId", "userId", "updatedAt");
CREATE UNIQUE INDEX "MaterialDownloadStat_materialId_day_key" ON "MaterialDownloadStat"("materialId", "day");
CREATE INDEX "MaterialDownloadStat_institutionId_day_count_idx" ON "MaterialDownloadStat"("institutionId", "day", "count");
CREATE UNIQUE INDEX "MaterialQuotaPolicy_institutionId_role_key" ON "MaterialQuotaPolicy"("institutionId", "role");

ALTER TABLE "Material" ADD CONSTRAINT "Material_uploaderId_fkey"
  FOREIGN KEY ("uploaderId") REFERENCES "User"("clerkId") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Material" ADD CONSTRAINT "Material_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("clerkId") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Material" ADD CONSTRAINT "Material_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Material" ADD CONSTRAINT "Material_programmeId_fkey"
  FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Material" ADD CONSTRAINT "Material_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialFile" ADD CONSTRAINT "MaterialFile_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialFile" ADD CONSTRAINT "MaterialFile_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialFile" ADD CONSTRAINT "MaterialFile_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Tag" ADD CONSTRAINT "Tag_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialTag" ADD CONSTRAINT "MaterialTag_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialTag" ADD CONSTRAINT "MaterialTag_tagId_fkey"
  FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialTag" ADD CONSTRAINT "MaterialTag_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialSelectedStudent" ADD CONSTRAINT "MaterialSelectedStudent_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialSelectedStudent" ADD CONSTRAINT "MaterialSelectedStudent_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialSelectedStudent" ADD CONSTRAINT "MaterialSelectedStudent_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialReport" ADD CONSTRAINT "MaterialReport_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialReport" ADD CONSTRAINT "MaterialReport_reporterId_fkey"
  FOREIGN KEY ("reporterId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialReport" ADD CONSTRAINT "MaterialReport_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialReport" ADD CONSTRAINT "MaterialReport_reviewerId_fkey"
  FOREIGN KEY ("reviewerId") REFERENCES "User"("clerkId") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialBookmark" ADD CONSTRAINT "MaterialBookmark_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialBookmark" ADD CONSTRAINT "MaterialBookmark_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialBookmark" ADD CONSTRAINT "MaterialBookmark_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialProgress" ADD CONSTRAINT "MaterialProgress_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialProgress" ADD CONSTRAINT "MaterialProgress_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialProgress" ADD CONSTRAINT "MaterialProgress_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialDownloadStat" ADD CONSTRAINT "MaterialDownloadStat_materialId_fkey"
  FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaterialDownloadStat" ADD CONSTRAINT "MaterialDownloadStat_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaterialQuotaPolicy" ADD CONSTRAINT "MaterialQuotaPolicy_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;