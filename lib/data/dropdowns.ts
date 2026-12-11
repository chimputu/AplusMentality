'use server';

import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR']);

async function requireSignedInUser() {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('Unauthorized');
  }

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true, role: true, institutionId: true },
  });
  if (!user) {
    throw new Error('User not found');
  }
  return user;
}

async function requireStaffUser() {
  const user = await requireSignedInUser();
  if (!STAFF_ROLES.has(user.role)) {
    throw new Error('Forbidden');
  }
  if (user.role !== 'SUPER_ADMIN' && !user.institutionId) {
    throw new Error('User must be assigned to an institution');
  }
  return user;
}

function resolveTenantInstitutionId(
  user: { role: string; institutionId: string | null },
  requestedInstitutionId?: string
): string | undefined {
  if (user.role === 'SUPER_ADMIN') {
    return requestedInstitutionId;
  }
  if (!user.institutionId) {
    throw new Error('User must be assigned to an institution');
  }
  if (requestedInstitutionId && requestedInstitutionId !== user.institutionId) {
    throw new Error('Forbidden: cross-institution access denied');
  }
  return user.institutionId;
}

/**
 * Single source of truth for all dropdown data fetchers.
 * Every dropdown in the app uses one of these functions.
 * Change the fetch logic once → every dropdown updates.
 */

export async function fetchInstitutionsForDropdown() {
  await requireSignedInUser();
  return prisma.university.findMany({
    where: { isActive: true, archivedAt: null },
    select: {
      id: true,
      name: true,
      shortName: true,
      slug: true,
      type: true,
      logoUrl: true,
    },
    orderBy: { name: 'asc' },
  });
}

/**
 * Returns ONLY Institution records with type UNIVERSITY.
 * This is the strict university query used by all dropdowns that should
 * show actual universities — not regulatory bodies, colleges, or polytechnics.
 */
export async function fetchStrictUniversitiesForDropdown() {
  await requireSignedInUser();
  return prisma.university.findMany({
    where: {
      isActive: true,
      archivedAt: null,
      type: 'UNIVERSITY',
    },
    select: {
      id: true,
      name: true,
      shortName: true,
      slug: true,
      type: true,
      logoUrl: true,
      periodType: true,
    },
    orderBy: { name: 'asc' },
  });
}

export async function fetchProgrammesForDropdown(institutionId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.programme.findMany({
    where: {
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      name: true,
      code: true,
      institutionId: true,
      facultyId: true,
      institution: {
        select: { id: true, name: true, shortName: true },
      },
    },
    orderBy: { name: 'asc' },
  });
}

export async function fetchFacultiesForDropdown(institutionId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.faculty.findMany({
    where: {
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      name: true,
      code: true,
      institutionId: true,
    },
    orderBy: { name: 'asc' },
  });
}

export async function fetchCoursesForDropdown(programmeId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user);

  return prisma.course.findMany({
    where: {
      ...(programmeId && { programmeId }),
      ...(scopedInstitutionId && { programme: { institutionId: scopedInstitutionId } }),
    },
    select: {
      id: true,
      code: true,
      title: true,
      programmeId: true,
      levelId: true,
      periodId: true,
      programme: {
        select: { id: true, name: true, code: true },
      },
    },
    orderBy: [{ code: 'asc' }],
  });
}

export async function fetchLevelsForDropdown(institutionId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.academicLevel.findMany({
    where: {
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      name: true,
      order: true,
      institutionId: true,
    },
    orderBy: { order: 'asc' },
  });
}

export async function fetchPeriodsForDropdown(institutionId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.academicPeriod.findMany({
    where: {
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      name: true,
      order: true,
      institutionId: true,
    },
    orderBy: { order: 'asc' },
  });
}

export async function fetchTutorsForDropdown(institutionId?: string) {
  const user = await requireStaffUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.user.findMany({
    where: {
      role: { in: ['LECTURER', 'ADMIN'] },
      isVerifiedTutor: true,
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      imageUrl: true,
      institutionId: true,
    },
    orderBy: { firstName: 'asc' },
  });
}

export async function fetchStudentsForDropdown(institutionId?: string) {
  const user = await requireStaffUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user, institutionId);

  return prisma.user.findMany({
    where: {
      role: 'STUDENT',
      ...(scopedInstitutionId && { institutionId: scopedInstitutionId }),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
    orderBy: { firstName: 'asc' },
  });
}

export async function fetchBranchesForDropdown(programmeId?: string) {
  const user = await requireSignedInUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user);

  return prisma.branch.findMany({
    where: {
      ...(programmeId && { programmeId }),
      ...(scopedInstitutionId && { programme: { institutionId: scopedInstitutionId } }),
    },
    select: {
      id: true,
      name: true,
      programmeId: true,
    },
    orderBy: { name: 'asc' },
  });
}

export async function fetchQuestionsForDropdown(courseId?: string) {
  const user = await requireStaffUser();
  const scopedInstitutionId = resolveTenantInstitutionId(user);

  return prisma.question.findMany({
    where: {
      ...(courseId && { courseId }),
      ...(scopedInstitutionId && {
        assessment: { course: { programme: { institutionId: scopedInstitutionId } } },
      }),
    },
    select: {
      id: true,
      prompt: true,
      type: true,
      courseId: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}
