import type { User } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';

type MaterialActor = Pick<User, 'id' | 'clerkId' | 'role' | 'institutionId'>;

export type MaterialUploadPermission =
  | { allowed: true; institutionId: string | null; programmeId: string | null }
  | { allowed: false; reason: string };

function denied(reason: string): MaterialUploadPermission {
  return { allowed: false, reason };
}

export async function authorizeMaterialUpload(
  actor: MaterialActor,
  input: { courseId?: string | null; programmeId?: string | null; selectedStudentIds?: string[]; visibility: string; type: string },
): Promise<MaterialUploadPermission> {
  if (actor.role === 'SUPER_ADMIN') {
    if (input.visibility !== 'PUBLIC' || input.courseId || input.programmeId || input.selectedStudentIds?.length) {
      return denied('Platform materials must be global and public.');
    }
    return { allowed: true, institutionId: null, programmeId: null };
  }

  if (!actor.institutionId) return denied('An institution is required for this role.');
  if (input.visibility === 'PUBLIC') return denied('Only platform administrators can publish public materials.');

  if (actor.role === 'STUDENT' && !['PAST_PAPER', 'NOTES'].includes(input.type)) {
    return denied('Students may contribute course notes and past papers only.');
  }

  if (actor.role === 'STUDENT' || actor.role === 'TUTOR' || actor.role === 'LECTURER') {
    if (!input.courseId) return denied('A course is required for this upload.');
  }

  if (input.visibility === 'COURSE' && !input.courseId) {
    return denied('Course visibility requires a course.');
  }

  if (input.visibility === 'SELECTED_STUDENTS' && actor.role === 'STUDENT') {
    return denied('Students cannot assign materials to selected students.');
  }
  if (input.visibility === 'SELECTED_STUDENTS' && (!input.courseId || !input.selectedStudentIds?.length)) {
    return denied('Selected-student materials require a course and at least one student.');
  }

  if (!input.courseId) {
    if (!input.programmeId) return { allowed: true, institutionId: actor.institutionId, programmeId: null };
    const programme = await prisma.programme.findUnique({
      where: { id: input.programmeId },
      select: { institutionId: true },
    });
    if (!programme || programme.institutionId !== actor.institutionId) {
      return denied('Programme is not available in your institution.');
    }
    return { allowed: true, institutionId: actor.institutionId, programmeId: input.programmeId };
  }

  const course = await prisma.course.findUnique({
    where: { id: input.courseId },
    select: {
      createdBy: true,
      tutorId: true,
      programmeId: true,
      programme: { select: { institutionId: true } },
    },
  });

  if (!course || course.programme?.institutionId !== actor.institutionId) {
    return denied('Course is not available in your institution.');
  }
  if (input.programmeId && input.programmeId !== course.programmeId) {
    return denied('Programme does not match the selected course.');
  }

  if (actor.role === 'STUDENT') {
    const enrollment = await prisma.enrollment.findUnique({
      where: { courseId_userId: { courseId: input.courseId, userId: actor.clerkId } },
      select: { id: true },
    });
    if (!enrollment) return denied('You must be enrolled in this course.');
  }

  if (actor.role === 'LECTURER' && course.createdBy !== actor.clerkId) {
    return denied('You are not authorized to contribute to this course.');
  }

  if (actor.role === 'TUTOR') {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: actor.id, institutionId: actor.institutionId, isActive: true },
      select: {
        id: true,
        primaryCourses: { where: { id: input.courseId }, select: { id: true } },
        specialties: { where: { courseId: input.courseId }, select: { id: true } },
      },
    });
    if (!tutor || (tutor.primaryCourses.length === 0 && tutor.specialties.length === 0)) {
      return denied('You are not assigned to this course.');
    }
  }

  if (input.visibility === 'SELECTED_STUDENTS') {
    const selectedIds = [...new Set(input.selectedStudentIds ?? [])];
    const students = await prisma.user.findMany({
      where: {
        clerkId: { in: selectedIds },
        institutionId: actor.institutionId,
        role: 'STUDENT',
        enrollments: { some: { courseId: input.courseId } },
      },
      select: { clerkId: true },
    });
    if (students.length !== selectedIds.length) {
      return denied('Selected students must be enrolled in this course at your institution.');
    }
  }

  return { allowed: true, institutionId: actor.institutionId, programmeId: course.programmeId };
}