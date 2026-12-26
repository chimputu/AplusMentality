CREATE TYPE "CourseTeachingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

CREATE TABLE "CourseTeachingApplication" (
    "id" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "message" VARCHAR(1000),
    "status" "CourseTeachingStatus" NOT NULL DEFAULT 'PENDING',
    "decidedById" TEXT,
    "decisionNote" VARCHAR(1000),
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CourseTeachingApplication_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CourseTeachingApplication_tutorId_courseId_key" ON "CourseTeachingApplication"("tutorId", "courseId");
CREATE INDEX "CourseTeachingApplication_courseId_status_idx" ON "CourseTeachingApplication"("courseId", "status");
CREATE INDEX "CourseTeachingApplication_status_createdAt_idx" ON "CourseTeachingApplication"("status", "createdAt");

ALTER TABLE "CourseTeachingApplication" ADD CONSTRAINT "CourseTeachingApplication_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Tutor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseTeachingApplication" ADD CONSTRAINT "CourseTeachingApplication_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
