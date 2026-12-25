'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client';

// ============================================
// Internal Helpers
// ============================================

async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');

  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    throw new Error('Admin access required');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }
  return user;
}

type AdminUser = Awaited<ReturnType<typeof requireAdmin>>;

async function getRequestId() {
  return (await headers()).get('x-request-id');
}

async function findTutorInAdminScope(id: string, admin: AdminUser) {
  const tutor = await prisma.tutor.findFirst({
    where: {
      id,
      ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }),
    },
  });
  if (!tutor) throw new Error('Tutor not found');
  return tutor;
}

async function assertTutorPlacementInScope(
  admin: AdminUser,
  placement: { institutionId?: string | null; programmeId?: string | null; branchId?: string | null; specialtyCourseIds?: string[] },
) {
  if (admin.role === 'SUPER_ADMIN') return;
  const institutionId = admin.institutionId!;

  if (placement.institutionId && placement.institutionId !== institutionId) {
    throw new Error('You can only manage tutors in your own institution.');
  }
  if (placement.programmeId) {
    const programme = await prisma.programme.findFirst({
      where: { id: placement.programmeId, institutionId },
      select: { id: true },
    });
    if (!programme) throw new Error('Programme does not belong to your institution.');
  }
  if (placement.branchId) {
    const branch = await prisma.branch.findFirst({
      where: {
        id: placement.branchId,
        ...(placement.programmeId && { programmeId: placement.programmeId }),
        programme: { institutionId },
      },
      select: { id: true },
    });
    if (!branch) throw new Error('Branch does not belong to your institution.');
  }
  if (placement.specialtyCourseIds?.length) {
    const courses = await prisma.course.findMany({
      where: {
        id: { in: placement.specialtyCourseIds },
        programme: { institutionId },
      },
      select: { id: true },
    });
    if (courses.length !== new Set(placement.specialtyCourseIds).size) {
      throw new Error('All tutor specialty courses must belong to your institution.');
    }
  }
}

// ============================================
// Schemas
// ============================================

const createTutorSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  bio: z.string().optional(),
  institutionId: z.string().optional(),
  programmeId: z.string().optional(),
  branchId: z.string().optional(),
  yearsExperience: z.number().min(0).max(60).default(0),
  availability: z.string().optional(),
  mode: z.string().default('online'),
  contactVia: z.string().default('form'),
  isVerified: z.boolean().default(false),
  isActive: z.boolean().default(true),
  specialtyCourseIds: z.array(z.string()).optional(),
});

const updateTutorSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  bio: z.string().optional(),
  institutionId: z.string().nullable().optional(),
  programmeId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  yearsExperience: z.number().min(0).max(60).optional(),
  availability: z.string().optional(),
  mode: z.string().optional(),
  contactVia: z.string().optional(),
  isVerified: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// ============================================
// Server Actions
// ============================================

export async function createTutor(rawInput: unknown) {
  const admin = await requireAdmin();

  const input = createTutorSchema.parse(rawInput);
  await assertTutorPlacementInScope(admin, input);

  // Check email uniqueness
  const existing = await prisma.tutor.findUnique({ where: { email: input.email } });
  if (existing) throw new Error('A tutor with this email already exists');

  const { specialtyCourseIds, ...tutorData } = input;

  const requestId = await getRequestId();
  const tutor = await prisma.$transaction(async (transaction) => {
    const created = await transaction.tutor.create({
      data: {
        fullName: tutorData.fullName,
        email: tutorData.email,
        phone: tutorData.phone,
        bio: tutorData.bio,
        institutionId: admin.role === 'ADMIN' ? admin.institutionId : tutorData.institutionId,
        programmeId: tutorData.programmeId,
        branchId: tutorData.branchId,
        yearsExperience: tutorData.yearsExperience,
        availability: tutorData.availability,
        mode: tutorData.mode,
        contactVia: tutorData.contactVia,
        isVerified: tutorData.isVerified,
        isActive: tutorData.isActive,
        specialties: specialtyCourseIds && specialtyCourseIds.length > 0
          ? {
              create: specialtyCourseIds.map((courseId) => ({
                course: { connect: { id: courseId } },
              })),
            }
          : undefined,
      } as Prisma.TutorCreateInput,
      include: {
        specialties: { include: { course: true } },
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: admin.institutionId,
      action: 'tutor.created',
      entityType: 'tutor',
      entityId: created.id,
      requestId,
    });

    return created;
  });

  revalidatePath('/admin/tutors');
  return tutor;
}

export async function updateTutor(id: string, rawInput: unknown) {
  const admin = await requireAdmin();

  const input = updateTutorSchema.parse(rawInput);
  const existing = await findTutorInAdminScope(id, admin);
  await assertTutorPlacementInScope(admin, {
    institutionId: input.institutionId === undefined ? existing.institutionId : input.institutionId,
    programmeId: input.programmeId === undefined ? existing.programmeId : input.programmeId,
    branchId: input.branchId === undefined ? existing.branchId : input.branchId,
  });

  const requestId = await getRequestId();
  const tutor = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.tutor.update({
      where: { id, ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }) },
      data: {
        ...input,
        ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }),
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: admin.institutionId,
      action: 'tutor.updated',
      entityType: 'tutor',
      entityId: updated.id,
      requestId,
    });
    if (input.isVerified !== undefined) {
      await writeSecurityAuditEvent(transaction, {
        actorId: admin.id,
        tenantId: admin.institutionId,
        action: input.isVerified ? 'tutor.verification.enabled' : 'tutor.verification.disabled',
        entityType: 'tutor',
        entityId: updated.id,
        requestId,
      });
    }
    if (input.isActive !== undefined) {
      await writeSecurityAuditEvent(transaction, {
        actorId: admin.id,
        tenantId: admin.institutionId,
        action: input.isActive ? 'tutor.status.enabled' : 'tutor.status.disabled',
        entityType: 'tutor',
        entityId: updated.id,
        requestId,
      });
    }

    return updated;
  });

  revalidatePath('/admin/tutors');
  revalidatePath(`/admin/tutors/${id}`);
  return tutor;
}

export async function toggleTutorStatus(id: string, isActive: boolean) {
  const admin = await requireAdmin();
  const existing = await findTutorInAdminScope(id, admin);
  const requestId = await getRequestId();

  await prisma.$transaction(async (transaction) => {
    await transaction.tutor.update({
      where: { id, ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }) },
      data: { isActive },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: admin.institutionId,
      action: isActive ? 'tutor.status.enabled' : 'tutor.status.disabled',
      entityType: 'tutor',
      entityId: existing.id,
      requestId,
    });
  });

  revalidatePath('/admin/tutors');
}

export async function toggleTutorVerified(id: string, isVerified: boolean) {
  const admin = await requireAdmin();
  const existing = await findTutorInAdminScope(id, admin);
  const requestId = await getRequestId();

  await prisma.$transaction(async (transaction) => {
    await transaction.tutor.update({
      where: { id, ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }) },
      data: { isVerified },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: admin.institutionId,
      action: isVerified ? 'tutor.verification.enabled' : 'tutor.verification.disabled',
      entityType: 'tutor',
      entityId: existing.id,
      requestId,
    });
  });

  revalidatePath('/admin/tutors');
  revalidatePath(`/admin/tutors/${id}`);
}

export async function deleteTutor(id: string) {
  const admin = await requireAdmin();
  const existing = await findTutorInAdminScope(id, admin);
  const requestId = await getRequestId();

  await prisma.$transaction(async (transaction) => {
    await transaction.tutor.delete({
      where: { id, ...(admin.role === 'ADMIN' && { institutionId: admin.institutionId! }) },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: admin.institutionId,
      action: 'tutor.deleted',
      entityType: 'tutor',
      entityId: existing.id,
      requestId,
    });
  });

  revalidatePath('/admin/tutors');
}

// ============================================
// Data Fetching (for dropdowns)
// ============================================

export async function listInstitutions() {
  const admin = await requireAdmin();
  return prisma.university.findMany({
    where: admin.role === 'SUPER_ADMIN' ? undefined : { id: admin.institutionId! },
    select: { id: true, name: true, slug: true },
    orderBy: { name: 'asc' },
  });
}

export async function listProgrammes(institutionId?: string) {
  const admin = await requireAdmin();
  const scopedInstitutionId = admin.role === 'SUPER_ADMIN' ? institutionId : admin.institutionId!;
  const where: Prisma.ProgrammeWhereInput = {};
  if (scopedInstitutionId) {
    where.institutionId = scopedInstitutionId;
  }
  return prisma.programme.findMany({
    where,
    select: { id: true, name: true, code: true, institution: { select: { name: true } } },
    orderBy: { name: 'asc' },
  });
}

export async function listBranches(programmeId: string) {
  const admin = await requireAdmin();
  return prisma.branch.findMany({
    where: {
      programmeId,
      ...(admin.role !== 'SUPER_ADMIN' && { programme: { institutionId: admin.institutionId! } }),
    },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}

export async function listCourses(institutionId?: string) {
  const admin = await requireAdmin();
  const scopedInstitutionId = admin.role === 'SUPER_ADMIN' ? institutionId : admin.institutionId!;
  const where: Prisma.CourseWhereInput = { isPublished: true };
  if (scopedInstitutionId) {
    where.programme = { institutionId: scopedInstitutionId };
  }
  return prisma.course.findMany({
    where,
    select: { id: true, code: true, title: true },
    orderBy: { title: 'asc' },
    take: 100,
  });
}
