import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { autoEnrollStudentInCurrentCourses } from '@/lib/auth/enrollment';
import { recordActivityLog } from '@/lib/audit-logger';

const bulkAcademicPromoteSchema = z
  .object({
    userIds: z.array(z.string().trim().min(1)).min(1).max(200), // User.clerkId values
    targetYear: z.number().int().min(1).max(10),
    targetPeriod: z.string().trim().max(50).nullable().optional(),
    carriedCourseIds: z.array(z.string().trim().min(1)).max(50).default([]),
    dryRun: z.boolean().default(true),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .strict();

// POST — preview (dryRun: true) or apply (dryRun: false) bulk academic year/period promotion
export async function POST(req: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (auth.role === 'ADMIN' && !auth.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = bulkAcademicPromoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid promotion payload', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const { userIds, targetYear, targetPeriod, carriedCourseIds, dryRun, notes } = parsed.data;
  const uniqueUserIds = Array.from(new Set(userIds));
  const uniqueCarriedIds = Array.from(new Set(carriedCourseIds));
  const normalizedPeriod = targetPeriod && targetPeriod.trim().length > 0 ? targetPeriod.trim() : null;

  // Fetch only STUDENT accounts inside the admin's institution
  const students = await prisma.user.findMany({
    where: {
      clerkId: { in: uniqueUserIds },
      role: 'STUDENT',
      ...(auth.role === 'ADMIN' ? { institutionId: auth.user.institutionId } : {}),
    },
    select: {
      id: true,
      clerkId: true,
      name: true,
      email: true,
      institutionId: true,
      programmeId: true,
      year: true,
      period: true,
    },
  });

  const eligibleSet = new Set(students.map((s) => s.clerkId));
  const skipped = uniqueUserIds.filter((id) => !eligibleSet.has(id));

  if (students.length === 0) {
    return NextResponse.json(
      { error: 'No eligible students found in your institution.', skipped },
      { status: 404 },
    );
  }

  // Validate carried courses belong to the admin's institution
  const carriedCourses =
    uniqueCarriedIds.length > 0
      ? await prisma.course.findMany({
          where: {
            id: { in: uniqueCarriedIds },
            ...(auth.role === 'ADMIN'
              ? { programme: { institutionId: auth.user.institutionId } }
              : {}),
          },
          select: { id: true, code: true, title: true },
        })
      : [];

  // Preview target courses per student
  const preview = await Promise.all(
    students.map(async (student) => {
      const targetCourses =
        student.institutionId && student.programmeId
          ? await prisma.course.findMany({
              where: {
                isPublished: true,
                programmeId: student.programmeId,
                programme: { institutionId: student.institutionId },
                year: targetYear,
                ...(normalizedPeriod !== null ? { period: normalizedPeriod } : {}),
              },
              select: { id: true, code: true, title: true },
            })
          : [];

      return {
        clerkId: student.clerkId,
        name: student.name ?? student.email,
        fromYear: student.year,
        fromPeriod: student.period,
        toYear: targetYear,
        toPeriod: normalizedPeriod,
        newCoursesCount: targetCourses.length,
        newCourses: targetCourses.map((c) => `${c.code} — ${c.title}`),
      };
    }),
  );

  if (dryRun) {
    return NextResponse.json({
      dryRun: true,
      studentCount: students.length,
      skipped,
      targetYear,
      targetPeriod: normalizedPeriod,
      carriedCourses: carriedCourses.map((c) => ({ id: c.id, code: c.code, title: c.title })),
      students: preview,
    });
  }

  // Apply promotion inside a transaction: update year/period + mark carried courses
  await prisma.$transaction(async (tx) => {
    await tx.user.updateMany({
      where: {
        clerkId: { in: students.map((s) => s.clerkId) },
        role: 'STUDENT',
        ...(auth.role === 'ADMIN' ? { institutionId: auth.user.institutionId } : {}),
      },
      data: {
        year: targetYear,
        period: normalizedPeriod,
      },
    });

    for (const student of students) {
      for (const course of carriedCourses) {
        await tx.enrollment.upsert({
          where: { courseId_userId: { courseId: course.id, userId: student.clerkId } },
          create: {
            courseId: course.id,
            userId: student.clerkId,
            status: 'CARRIED',
            source: 'ADMIN_CARRIED',
            notes: notes || `Carried during promotion to Year ${targetYear}`,
            enrolledBy: auth.user.id,
          },
          update: {
            status: 'CARRIED',
            source: 'ADMIN_CARRIED',
            notes: notes || `Carried during promotion to Year ${targetYear}`,
            enrolledBy: auth.user.id,
          },
        });
      }
    }
  });

  // Auto-enrol each promoted student into published courses for their new year/period
  let autoEnrolledTotal = 0;
  for (const student of students) {
    autoEnrolledTotal += await autoEnrollStudentInCurrentCourses({
      clerkId: student.clerkId,
      institutionId: student.institutionId,
      programmeId: student.programmeId,
      year: targetYear,
      period: normalizedPeriod,
    });
  }

  void recordActivityLog({
    userId: auth.user.id,
    universityId: auth.user.institutionId,
    userRole: auth.role,
    category: 'ADMIN_ACTION',
    action: `Bulk promoted ${students.length} student(s) to Year ${targetYear}${normalizedPeriod ? ` (${normalizedPeriod})` : ''}`,
    request: req,
    resourceType: 'User',
    metadata: {
      promotedCount: students.length,
      skippedCount: skipped.length,
      targetYear,
      targetPeriod: normalizedPeriod,
      carriedCourseIds: carriedCourses.map((c) => c.id),
      autoEnrolledTotal,
      notes: notes || null,
    },
  });

  return NextResponse.json({
    dryRun: false,
    promotedCount: students.length,
    skipped,
    targetYear,
    targetPeriod: normalizedPeriod,
    carriedCoursesCount: carriedCourses.length,
    autoEnrolledTotal,
  });
}
