-- CreateEnum
CREATE TYPE "CourseResourceStatus" AS ENUM ('PROPOSED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CourseResourceRequestStatus" AS ENUM ('OPEN', 'FULFILLED', 'DISMISSED');

-- CreateTable
CREATE TABLE "CourseResource" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "bookId" TEXT,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT,
    "url" TEXT NOT NULL,
    "downloadPdfUrl" TEXT,
    "license" TEXT NOT NULL,
    "attribution" TEXT,
    "notes" VARCHAR(1000),
    "permissionConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "status" "CourseResourceStatus" NOT NULL DEFAULT 'PROPOSED',
    "matchReason" TEXT,
    "proposedById" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseResourceRequest" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topic" VARCHAR(200) NOT NULL,
    "details" VARCHAR(1000),
    "status" "CourseResourceRequestStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseResourceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CourseResource_courseId_status_idx" ON "CourseResource"("courseId", "status");

-- CreateIndex
CREATE INDEX "CourseResource_status_createdAt_idx" ON "CourseResource"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CourseResource_source_idx" ON "CourseResource"("source");

-- CreateIndex
CREATE UNIQUE INDEX "CourseResource_courseId_url_key" ON "CourseResource"("courseId", "url");

-- CreateIndex
CREATE INDEX "CourseResourceRequest_courseId_status_idx" ON "CourseResourceRequest"("courseId", "status");

-- CreateIndex
CREATE INDEX "CourseResourceRequest_status_createdAt_idx" ON "CourseResourceRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CourseResourceRequest_userId_idx" ON "CourseResourceRequest"("userId");

-- AddForeignKey
ALTER TABLE "CourseResource" ADD CONSTRAINT "CourseResource_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseResource" ADD CONSTRAINT "CourseResource_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseResourceRequest" ADD CONSTRAINT "CourseResourceRequest_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseResourceRequest" ADD CONSTRAINT "CourseResourceRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkId") ON DELETE CASCADE ON UPDATE CASCADE;
