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
    carriedCoursesByStudent: z
      .record(z.string().trim().min(1), z.array(z.string().trim().min(1)).max(50))
      .default({}),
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

  const { userIds, targetYear, targetPeriod, carriedCoursesByStudent, dryRun, notes } = parsed.data;
  const uniqueUserIds = Array.from(new Set(userIds));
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

  // Validate all requested carried courses belong to the admin's institution
  const allRequestedCarriedIds = Array.from(
    new Set(students.flatMap((s) => carriedCoursesByStudent[s.clerkId] ?? [])),
  );

  const validCarriedCourses =
    allRequestedCarriedIds.length > 0
      ? await prisma.course.findMany({
          where: {
            id: { in: allRequestedCarriedIds },
            ...(auth.role === 'ADMIN'
              ? { programme: { institutionId: auth.user.institutionId } }
              : {}),
          },
          select: { id: true, code: true, title: true },
        })
      : [];

  const validCourseById = new Map(validCarriedCourses.map((c) => [c.id, c]));

  // Resolve each student's individual carried courses
  const studentCarriedMap = new Map<string, Array<{ id: string; code: string; title: string }>>();
  for (const student of students) {
    const requestedIds = Array.from(new Set(carriedCoursesByStudent[student.clerkId] ?? []));
    const resolved = requestedIds
      .map((id) => validCourseById.get(id))
      .filter((c): c is { id: string; code: string; title: string } => Boolean(c));
    studentCarriedMap.set(student.clerkId, resolved);
  }

  // Preview target courses and carried courses per student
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

      const studentCarried = studentCarriedMap.get(student.clerkId) ?? [];

      return {
        clerkId: student.clerkId,
        name: student.name ?? student.email,
        fromYear: student.year,
        fromPeriod: student.period,
        toYear: targetYear,
        toPeriod: normalizedPeriod,
        newCoursesCount: targetCourses.length,
        newCourses: targetCourses.map((c) => `${c.code} — ${c.title}`),
        carriedCourses: studentCarried,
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
      students: preview,
    });
  }

  // Apply promotion atomically: year/period update + per-student carried upserts + auto-enrolment
  const { autoEnrolledTotal, totalCarriedUpserts } = await prisma.$transaction(
    async (tx) => {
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

      let carriedCount = 0;
      let enrolledCount = 0;

      for (const student of students) {
        const studentCarried = studentCarriedMap.get(student.clerkId) ?? [];
        for (const course of studentCarried) {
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
          carriedCount += 1;
        }

        enrolledCount += await autoEnrollStudentInCurrentCourses(
          {
            clerkId: student.clerkId,
            institutionId: student.institutionId,
            programmeId: student.programmeId,
            year: targetYear,
            period: normalizedPeriod,
          },
          tx,
        );
      }

      return { autoEnrolledTotal: enrolledCount, totalCarriedUpserts: carriedCount };
    },
    { timeout: 30000 },
  );

  const loggedCarriedByStudent: Record<string, string[]> = {};
  for (const [clerkId, list] of studentCarriedMap.entries()) {
    if (list.length > 0) {
      loggedCarriedByStudent[clerkId] = list.map((c) => c.id);
    }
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
      carriedCoursesByStudent: loggedCarriedByStudent,
      totalCarriedUpserts,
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
    carriedCoursesCount: totalCarriedUpserts,
    autoEnrolledTotal,
    students: preview,
  });
}
