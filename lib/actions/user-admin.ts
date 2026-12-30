'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import { isPlaceholderEmail } from '@/lib/auth/email-utils';
import {
  assertCanAssignRole,
  assertNotLastSuperAdmin,
  assertRoleInstitutionInvariant,
} from '@/lib/auth/role-guards';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';
import { z } from 'zod';
import { Role, type Prisma } from '../../generated/prisma/client';
import { clerkClient } from '@clerk/nextjs/server';
import { updateUserClerkOrgRole, APP_ROLE_TO_CLERK, addUserToClerkOrg } from '@/lib/clerk-org';
import { checkRoleHierarchy } from '@/lib/auth';
import { recordActivityLog } from '@/lib/audit-logger';
import { autoEnrollStudentInCurrentCourses } from '@/lib/auth/enrollment';

// ============================================
// Internal Helpers
// ============================================

async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true, role: true, clerkId: true, institutionId: true, email: true },
  });
  if (!user) throw new Error('User not found');

  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    throw new Error('Admin access required');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }
  return user;
}

/**
 * Enforce tenant isolation: ensure the target user belongs to the same institution
 * as the admin. SUPER_ADMIN bypasses this check entirely.
 */
async function requireSameInstitution(adminUser: Awaited<ReturnType<typeof requireAdmin>>, targetClerkId: string) {
  if (adminUser.role === 'SUPER_ADMIN') return; // SUPER_ADMIN bypasses

  const targetUser = await prisma.user.findUnique({
    where: { clerkId: targetClerkId },
    select: { institutionId: true },
  });
  if (!targetUser) throw new Error('User not found');
  if (targetUser.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
}

async function getRequestId() {
  return (await headers()).get('x-request-id');
}

// ============================================
// Schemas
// ============================================

const updateUserRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

const reassignUserAcademicSchema = z.object({
  institutionId: z.string().optional(),
  facultyId: z.string().optional(),
  programmeId: z.string().optional(),
  levelId: z.string().optional(),
  periodId: z.string().optional(),
  branchId: z.string().optional(),
});

const joinUniversitySchema = z.object({
  slug: z.string().min(1),
  programmeId: z.string().optional(),
  year: z.coerce.number().int().min(1).max(10).optional(),
  period: z.string().optional(),
  branchId: z.string().optional(),
});

const completeOnboardingSchema = z.object({
  institutionId: z.string().min(1),
  programmeId: z.string().optional(),
  year: z.coerce.number().int().min(1).max(10).optional(),
  period: z.string().optional(),
  branchId: z.string().optional(),
});

// ============================================
// Server Actions
// ============================================

export async function listUsers(filters?: {
  role?: Role;
  institutionId?: string | null;
  search?: string;
  onboarded?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const adminUser = await requireAdmin();

  const page = filters?.page || 1;
  const pageSize = filters?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.UserWhereInput = {};

  // Strict tenant isolation: ADMIN can only see users in their own institution
  // SUPER_ADMIN bypasses this and sees all users globally
  if (adminUser.role === 'ADMIN') {
    where.institutionId = adminUser.institutionId;
    // Role hierarchy: ADMIN cannot see peers (ADMIN) or higher (SUPER_ADMIN)
    // Only show users with roles strictly below ADMIN
    where.role = { in: ['STUDENT', 'TUTOR', 'LECTURER'] };
  }
  // SUPER_ADMIN: no institution filter — full global visibility

  if (filters?.role && adminUser.role === 'SUPER_ADMIN') where.role = filters.role;
  if (filters?.role && adminUser.role === 'ADMIN' && ['STUDENT', 'TUTOR', 'LECTURER'].includes(filters.role)) {
    where.role = filters.role;
  }
  // Only allow SUPER_ADMIN to filter by institutionId from query params
  if (adminUser.role === 'SUPER_ADMIN' && filters?.institutionId !== undefined) where.institutionId = filters.institutionId;
  if (filters?.onboarded !== undefined) where.onboarded = filters.onboarded;
  if (filters?.search) {
    where.OR = [
      { email: { contains: filters.search, mode: 'insensitive' } },
      { name: { contains: filters.search, mode: 'insensitive' } },
      { firstName: { contains: filters.search, mode: 'insensitive' } },
      { lastName: { contains: filters.search, mode: 'insensitive' } },
      { username: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
      include: {
        institution: { select: { id: true, name: true } },
        programme: { select: { id: true, name: true, code: true } },
        branch: { select: { id: true, name: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users: users.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getUser(id: string) {
  const adminUser = await requireAdmin();
  // The id parameter is a Prisma user id, not clerkId — need to look up clerkId first
  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, clerkId: true, institutionId: true, role: true },
  });
  if (!targetUser) throw new Error('User not found');
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && targetUser.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
  // Role hierarchy: ADMIN cannot view or manage SUPER_ADMIN or peer ADMIN
  if (adminUser.role === 'ADMIN' && (targetUser.role === 'SUPER_ADMIN' || targetUser.role === 'ADMIN')) {
    throw new Error('Unauthorized: You do not have permission to manage this user.');
  }

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      institution: { select: { id: true, name: true, slug: true } },
      programme: { select: { id: true, name: true, code: true } },
      branch: { select: { id: true, name: true } },
      enrollments: {
        include: {
          course: { select: { id: true, code: true, title: true } },
        },
      },
      courses: { select: { id: true, code: true, title: true } },
      announcements: { select: { id: true, title: true, createdAt: true } },
    },
  });

  if (!user) throw new Error('User not found');

  return {
    ...user,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    enrollments: user.enrollments.map((e) => ({
      ...e,
      enrolledAt: e.enrolledAt.toISOString(),
    })),
    announcements: user.announcements.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function updateUserRole(id: string, rawInput: unknown) {
  const adminUser = await requireAdmin();

  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, clerkId: true, institutionId: true, role: true },
  });
  if (!targetUser) throw new Error('User not found');
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && targetUser.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }

  const input = updateUserRoleSchema.parse(rawInput);

  // Role hierarchy & SUPER_ADMIN-only promotion checks
  assertCanAssignRole(adminUser.role, targetUser.role, input.role);

  const nextInstitutionId = input.role === 'SUPER_ADMIN' ? null : targetUser.institutionId;
  assertRoleInstitutionInvariant(input.role, nextInstitutionId, true);

  const requestId = await getRequestId();
  const user = await prisma.$transaction(async (transaction) => {
    await assertNotLastSuperAdmin(transaction, targetUser, 'demote', input.role);

    const updated = await transaction.user.update({
      where: { id },
      data: {
        role: input.role,
        ...(input.role === 'SUPER_ADMIN'
          ? { institutionId: null, clerkOrgId: null, clerkOrgRole: null }
          : {}),
      },
      include: {
        institution: { select: { clerkOrgId: true } },
      },
    });

    if (targetUser.role !== updated.role) {
      await writeSecurityAuditEvent(transaction, {
        actorId: adminUser.id,
        tenantId: updated.institutionId ?? targetUser.institutionId ?? adminUser.institutionId,
        action: 'user.role.changed',
        entityType: 'user',
        entityId: targetUser.id,
        requestId,
      });
      await writeAuditLog(transaction, {
        actorId: adminUser.id,
        action: 'user.role.changed',
        targetType: 'user',
        targetId: targetUser.id,
        metadata: {
          previousRole: targetUser.role,
          newRole: updated.role,
          institutionId: updated.institutionId,
        },
      });
    }

    return updated;
  });

  if (targetUser.role !== user.role) {
    await recordActivityLog({
      userId: targetUser.id,
      universityId: user.institutionId ?? targetUser.institutionId,
      userRole: user.role,
      category: 'ROLE_CHANGE',
      action: `Role changed from ${targetUser.role} to ${user.role}`,
      request: await headers(),
      resourceType: 'User',
      resourceId: targetUser.id,
      metadata: {
        actorId: adminUser.id,
        actorRole: adminUser.role,
        previousRole: targetUser.role,
        newRole: user.role,
      },
    });
  }

  // Mirror authoritative DB role & institutionId into Clerk publicMetadata
  if (user.clerkId) {
    await mirrorUserRoleMetadataToClerk(user.clerkId, user.role, user.institutionId);
  }

  // Sync non-SUPER_ADMIN role change to Clerk org membership for display consistency
  const clerkOrgRole = APP_ROLE_TO_CLERK[input.role];
  if (input.role !== 'SUPER_ADMIN' && clerkOrgRole && user.clerkId) {
    // Try to sync via the user's institution org
    if (user.institution?.clerkOrgId) {
      await updateUserClerkOrgRole(user.clerkId, user.institution.clerkOrgId, clerkOrgRole)
        .catch(() => console.error('[ServerAction] Failed to sync role to Clerk'));
    }
    // Also check active clerkOrgId on the user
    const activeOrgId = user.clerkOrgId;
    if (activeOrgId && activeOrgId !== user.institution?.clerkOrgId) {
      await updateUserClerkOrgRole(user.clerkId, activeOrgId, clerkOrgRole)
        .catch(() => console.error('[ServerAction] Failed to sync role to Clerk (active org)'));
    }
  }

  revalidatePath('/admin/users');
  return { success: true, role: user.role };
}

export async function reassignUserAcademic(id: string, rawInput: unknown) {
  const adminUser = await requireAdmin();

  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, clerkId: true, institutionId: true, role: true },
  });
  if (!targetUser) throw new Error('User not found');
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && targetUser.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
  // Role hierarchy: ADMIN cannot reassign academic profile of SUPER_ADMIN or peer ADMIN
  if (adminUser.role === 'ADMIN' && (targetUser.role === 'SUPER_ADMIN' || targetUser.role === 'ADMIN')) {
    throw new Error('Unauthorized: You do not have permission to manage this user.');
  }

  const input = reassignUserAcademicSchema.parse(rawInput);

  // SECURITY (C4): Only SUPER_ADMIN can transfer a user between institutions
  if (
    input.institutionId !== undefined &&
    input.institutionId !== targetUser.institutionId &&
    adminUser.role !== 'SUPER_ADMIN'
  ) {
    throw new Error('Unauthorized: Only SUPER_ADMIN can move a user to a different institution.');
  }

  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.institutionId !== undefined) {
    data.institutionId = input.institutionId || null;
    if (input.institutionId && input.institutionId !== targetUser.institutionId) {
      const targetInst = await prisma.university.findUnique({
        where: { id: input.institutionId },
        select: { clerkOrgId: true },
      });
      data.clerkOrgId = targetInst?.clerkOrgId ?? null;
      if (input.programmeId === undefined) data.programmeId = null;
      if (input.branchId === undefined) data.branchId = null;
    }
  }
  if (input.facultyId !== undefined) data.programmeId = input.programmeId || null;
  if (input.programmeId !== undefined) data.programmeId = input.programmeId || null;
  if (input.levelId !== undefined) {
    // Map levelId to year number
    const level = await prisma.academicLevel.findUnique({ where: { id: input.levelId } });
    if (level) data.year = level.order;
  }
  if (input.periodId !== undefined) {
    const period = await prisma.academicPeriod.findUnique({ where: { id: input.periodId } });
    if (period) data.period = String(period.order);
  }
  if (input.branchId !== undefined) data.branchId = input.branchId || null;

  const requestId = await getRequestId();
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id },
      data,
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: adminUser.id,
      tenantId: targetUser.institutionId ?? adminUser.institutionId,
      action: 'user.academic_profile.changed',
      entityType: 'user',
      entityId: targetUser.id,
      requestId,
    });
  });

  // Mirror the (possibly changed) institutionId into Clerk publicMetadata
  if (input.institutionId !== undefined) {
    await mirrorUserRoleMetadataToClerk(
      targetUser.clerkId,
      targetUser.role,
      input.institutionId || null
    );
  }

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${id}`);
  return { success: true };
}

export async function deactivateUser(id: string) {
  const adminUser = await requireAdmin();

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error('User not found');

  // Data isolation: University admins can only deactivate users in their own institution
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && user.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
  // Role hierarchy: ADMIN cannot deactivate SUPER_ADMIN or peer ADMIN
  if (adminUser.role === 'ADMIN' && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
    throw new Error('Unauthorized: You do not have permission to manage this user.');
  }

  // Block deactivating the last SUPER_ADMIN
  await assertNotLastSuperAdmin(prisma, user, 'deactivate');

  // Ban user in Clerk (revokes sessions and prevents sign-in)
  try {
    const client = await clerkClient();
    await client.users.banUser(user.clerkId);
  } catch {
    console.error('Failed to ban user in Clerk');
    // Continue anyway — user is deactivated in our DB
  }

  const requestId = await getRequestId();
  await prisma.$transaction(async (transaction) => {
    await assertNotLastSuperAdmin(transaction, user, 'deactivate');
    await transaction.user.update({
      where: { id },
      data: {
        banned: true,
        onboarded: false,
        ...(user.role === 'STUDENT' || user.role === 'SUPER_ADMIN'
          ? { institutionId: null }
          : {}),
        programmeId: null,
        branchId: null,
        year: null,
        period: null,
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: adminUser.id,
      tenantId: user.institutionId ?? adminUser.institutionId,
      action: 'user.deactivated',
      entityType: 'user',
      entityId: user.id,
      requestId,
    });
    await writeAuditLog(transaction, {
      actorId: adminUser.id,
      action: 'user.deactivated',
      targetType: 'user',
      targetId: user.id,
      metadata: { role: user.role, institutionId: user.institutionId },
    });
  });

  await recordActivityLog({
    userId: user.id,
    universityId: user.institutionId,
    userRole: user.role,
    category: 'ADMIN_ACTION',
    action: 'Account suspended (deactivated)',
    status: 'WARNING',
    request: await headers(),
    resourceType: 'User',
    resourceId: user.id,
    metadata: { actorId: adminUser.id, actorRole: adminUser.role },
  });

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${id}`);
  return { success: true };
}

export async function reactivateUser(id: string) {
  const adminUser = await requireAdmin();

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error('User not found');

  // Data isolation: University admins can only reactivate users in their own institution
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && user.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
  // Role hierarchy: ADMIN cannot reactivate SUPER_ADMIN or peer ADMIN
  if (adminUser.role === 'ADMIN' && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
    throw new Error('Unauthorized: You do not have permission to manage this user.');
  }

  // Unban user in Clerk (allows sign-in again)
  try {
    const client = await clerkClient();
    await client.users.unbanUser(user.clerkId);
  } catch {
    console.error('Failed to unban user in Clerk');
    throw new Error('Failed to reactivate user');
  }

  const requestId = await getRequestId();
  await prisma.$transaction((transaction) => writeSecurityAuditEvent(transaction, {
    actorId: adminUser.id,
    tenantId: user.institutionId ?? adminUser.institutionId,
    action: 'user.reactivated',
    entityType: 'user',
    entityId: user.id,
    requestId,
  }));

  await recordActivityLog({
    userId: user.id,
    universityId: user.institutionId,
    userRole: user.role,
    category: 'ADMIN_ACTION',
    action: 'Account reactivated',
    request: await headers(),
    resourceType: 'User',
    resourceId: user.id,
    metadata: { actorId: adminUser.id, actorRole: adminUser.role },
  });

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${id}`);
  return { success: true };
}

export async function deleteUser(id: string) {
  const adminUser = await requireAdmin();

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error('User not found');

  // Data isolation: University admins can only delete users in their own institution
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && user.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage users in your own university.');
  }
  // Role hierarchy: ADMIN cannot delete SUPER_ADMIN or peer ADMIN
  if (adminUser.role === 'ADMIN' && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
    throw new Error('Unauthorized: You do not have permission to manage this user.');
  }

  // Block deleting the last SUPER_ADMIN before touching Clerk or DB
  await assertNotLastSuperAdmin(prisma, user, 'delete');

  // Delete from Clerk
  try {
    const client = await clerkClient();
    await client.users.deleteUser(user.clerkId);
  } catch {
    console.error('Failed to delete user from Clerk');
    // Continue anyway — delete from our DB
  }

  const requestId = await getRequestId();
  await prisma.$transaction(async (transaction) => {
    await assertNotLastSuperAdmin(transaction, user, 'delete');
    await transaction.user.delete({ where: { id } });
    await writeSecurityAuditEvent(transaction, {
      actorId: adminUser.id,
      tenantId: user.institutionId ?? adminUser.institutionId,
      action: 'user.deleted',
      entityType: 'user',
      entityId: user.id,
      requestId,
    });
    await writeAuditLog(transaction, {
      actorId: adminUser.id,
      action: 'user.deleted',
      targetType: 'user',
      targetId: user.id,
      metadata: { clerkId: user.clerkId, role: user.role, institutionId: user.institutionId },
    });
  });

  revalidatePath('/admin/users');
  return { success: true };
}

/**
 * Magic Join Link Server Action — handles the full join flow with Clerk double-write.
 *
 * 1. Finds the Organization (Institution or University) by its join slug.
 * 2. **Clerk Write:** Adds the user to the Clerk organization as `org:member`.
 * 3. **Prisma Write:** Updates the User with academic data and marks as onboarded.
 * 4. Returns success/error; the caller redirects to `/student`.
 *
 * Graceful degradation: Prisma write always succeeds even if Clerk fails.
 */
export async function joinUniversity(rawInput: unknown) {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    return { error: 'You must be logged in to join.' };
  }

  const input = joinUniversitySchema.parse(rawInput);

  // Find the organization by slug — check Institution first, then University
  const institution = await prisma.university.findUnique({
    where: { slug: input.slug },
    select: { id: true, name: true, clerkOrgId: true, isActive: true, archivedAt: true },
  });

  if (institution && (institution.archivedAt || institution.isActive === false)) {
    return { error: 'This institution is archived and is no longer accepting new signups.' };
  }

  const university = await prisma.legacyUniversity.findUnique({
    where: { joinSlug: input.slug },
    select: { id: true, name: true },
  });

  let orgType: 'institution' | 'university' | null = null;
  let orgId: string;
  let clerkOrgId: string | null = null;
  let orgName: string;

  if (institution) {
    orgType = 'institution';
    orgId = institution.id;
    clerkOrgId = institution.clerkOrgId;
    orgName = institution.name;
  } else if (university) {
    orgType = 'university';
    orgId = university.id;
    orgName = university.name;
  } else {
    return { error: 'Organization not found. The join link may be invalid.' };
  }

  // Find or create the Prisma user record, healing placeholder emails from Clerk
  let user = await prisma.user.findUnique({
    where: { clerkId: clerkUserId },
  });

  let resolvedVerifiedEmail: string | null = null;
  let clerkProfilePatch: Record<string, string | null> = {};

  if (!user || isPlaceholderEmail(user.email)) {
    let clerkUser;
    try {
      clerkUser = await (await clerkClient()).users.getUser(clerkUserId);
    } catch {
      return { error: 'Unable to verify your Clerk account profile right now. Please try again.' };
    }
    const primaryEmailObj =
      clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId) ??
      clerkUser.primaryEmailAddress ??
      clerkUser.emailAddresses?.[0];
    if (!primaryEmailObj?.emailAddress || primaryEmailObj.verification?.status !== 'verified') {
      return { error: 'Please verify your email address before joining an institution.' };
    }
    resolvedVerifiedEmail = primaryEmailObj.emailAddress;
    clerkProfilePatch = {
      ...(user?.firstName ? {} : { firstName: clerkUser.firstName ?? null }),
      ...(user?.lastName ? {} : { lastName: clerkUser.lastName ?? null }),
      ...(user?.name ? {} : { name: clerkUser.fullName ?? null }),
      ...(user?.imageUrl ? {} : { imageUrl: clerkUser.imageUrl ?? null }),
    };

    if (!user) {
      user = await prisma.user.create({
        data: {
          clerkId: clerkUserId,
          email: resolvedVerifiedEmail,
          firstName: clerkUser.firstName,
          lastName: clerkUser.lastName,
          name: clerkUser.fullName,
          imageUrl: clerkUser.imageUrl,
          role: 'STUDENT',
        },
      });
    }
  }

  // SECURITY (C4): Prevent post-onboarding institution switching for all non-SUPER_ADMIN roles
  if (user.onboarded && user.role !== 'SUPER_ADMIN') {
    return { error: 'Your institution is already locked after onboarding. Submit an institution change request instead.' };
  }

  // Build the Prisma update data — never downgrade privileged roles, and heal placeholder email
  const updateData: Prisma.UserUncheckedUpdateInput = {
    role: user.role === 'STUDENT' ? 'STUDENT' : user.role,
    onboarded: true,
    ...(resolvedVerifiedEmail && isPlaceholderEmail(user.email)
      ? { email: resolvedVerifiedEmail, ...clerkProfilePatch }
      : {}),
  };

  // Always use the canonical institution field
  updateData.institutionId = orgId;

  if (input.programmeId) updateData.programmeId = input.programmeId;
  if (input.year) updateData.year = input.year;
  if (input.period) updateData.period = input.period;
  if (input.branchId) updateData.branchId = input.branchId;

  // Also update clerkOrgId on the user if available
  if (clerkOrgId) {
    updateData.clerkOrgId = clerkOrgId;
    updateData.clerkOrgRole = 'org:member';
  }

  // --- Clerk Write: Add user to Clerk organization ---
  if (clerkOrgId) {
    const clerkResult = await addUserToClerkOrg(clerkUserId, clerkOrgId, 'org:member');
    if (!clerkResult.success) {
      // Log but don't fail — Prisma write is the source of truth
      console.warn('[joinUniversity] Clerk organization membership sync failed');
    }
  }

  // --- Prisma Write: Always commit ---
  const requestId = await getRequestId();
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: user.id },
      data: updateData,
    });
    await writeSecurityAuditEvent(transaction, {
      actorId: user.id,
      tenantId: orgId,
      action: 'user.institution.joined',
      entityType: 'user',
      entityId: user.id,
      requestId,
    });
  });

  await mirrorUserRoleMetadataToClerk(user.clerkId, user.role, orgId);

  revalidatePath('/student');
  return { success: true, orgType, orgName };
}

/**
 * Complete Onboarding Server Action — handles the standard onboarding form flow.
 *
 * 1. Authenticates the user via Clerk.
 * 2. Looks up the institution's Clerk organization ID.
 * 3. **Clerk Write:** Adds the user to the Clerk organization as `org:member`.
 * 4. **Prisma Write:** Updates the User with academic data and marks as onboarded.
 *
 * Graceful degradation: Prisma write always succeeds even if Clerk fails.
 */
export async function completeOnboarding(rawInput: unknown) {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    return { error: 'You must be logged in to complete onboarding.' };
  }

  const parsed = completeOnboardingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Please check your onboarding details and try again.' };
  }
  const input = parsed.data;

  // Find the institution and its Clerk org ID
  const institution = await prisma.university.findUnique({
    where: { id: input.institutionId },
    select: { id: true, name: true, clerkOrgId: true, isActive: true, archivedAt: true },
  });

  if (!institution) {
    return { error: 'Institution not found.' };
  }

  if (institution.archivedAt || institution.isActive === false) {
    return { error: 'This institution is archived and is no longer accepting new signups.' };
  }

  // Find or create the Prisma user record, healing placeholder emails from Clerk
  let user = await prisma.user.findUnique({
    where: { clerkId: clerkUserId },
  });

  let resolvedVerifiedEmail: string | null = null;
  let clerkProfilePatch: Record<string, string | null> = {};

  if (!user || isPlaceholderEmail(user.email)) {
    let clerkUser;
    try {
      clerkUser = await (await clerkClient()).users.getUser(clerkUserId);
    } catch {
      return { error: 'Unable to verify your Clerk account profile right now. Please try again.' };
    }
    const primaryEmailObj =
      clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId) ??
      clerkUser.primaryEmailAddress ??
      clerkUser.emailAddresses?.[0];
    if (!primaryEmailObj?.emailAddress || primaryEmailObj.verification?.status !== 'verified') {
      return { error: 'Please verify your email address before completing onboarding.' };
    }
    resolvedVerifiedEmail = primaryEmailObj.emailAddress;
    clerkProfilePatch = {
      ...(user?.firstName ? {} : { firstName: clerkUser.firstName ?? null }),
      ...(user?.lastName ? {} : { lastName: clerkUser.lastName ?? null }),
      ...(user?.name ? {} : { name: clerkUser.fullName ?? null }),
      ...(user?.imageUrl ? {} : { imageUrl: clerkUser.imageUrl ?? null }),
    };

    if (!user) {
      user = await prisma.user.create({
        data: {
          clerkId: clerkUserId,
          email: resolvedVerifiedEmail,
          firstName: clerkUser.firstName,
          lastName: clerkUser.lastName,
          name: clerkUser.fullName,
          imageUrl: clerkUser.imageUrl,
          role: 'STUDENT',
        },
      });
    }
  }

  // SECURITY (C4): Prevent post-onboarding institution switching for all non-SUPER_ADMIN roles
  if (user.onboarded && user.role !== 'SUPER_ADMIN') {
    return { error: 'Onboarding is already complete. Submit an institution change request to change universities.' };
  }

  // Build the Prisma update data — never downgrade privileged roles, and heal placeholder email
  const updateData: Prisma.UserUncheckedUpdateInput = {
    role: user.role === 'STUDENT' ? 'STUDENT' : user.role,
    onboarded: true,
    institutionId: institution.id,
    ...(resolvedVerifiedEmail && isPlaceholderEmail(user.email)
      ? { email: resolvedVerifiedEmail, ...clerkProfilePatch }
      : {}),
  };

  if (input.programmeId) updateData.programmeId = input.programmeId;
  if (input.year) updateData.year = input.year;
  if (input.period) updateData.period = input.period;
  if (input.branchId) updateData.branchId = input.branchId;

  // Update clerkOrgId on the user if available
  if (institution.clerkOrgId) {
    updateData.clerkOrgId = institution.clerkOrgId;
    updateData.clerkOrgRole = 'org:member';
  }

  // --- Clerk Write: Add user to Clerk organization ---
  if (institution.clerkOrgId) {
    const clerkResult = await addUserToClerkOrg(clerkUserId, institution.clerkOrgId, 'org:member');
    if (!clerkResult.success) {
      // Log but don't fail — Prisma write is the source of truth
      console.warn('[completeOnboarding] Clerk organization membership sync failed');
    }
  }

  // --- Prisma Write: Always commit ---
  const requestId = await getRequestId();
  let enrolledCount = 0;
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: user.id },
      data: updateData,
    });
    if (user.role === 'STUDENT' && input.programmeId) {
      enrolledCount = await autoEnrollStudentInCurrentCourses(
        {
          clerkId: clerkUserId,
          institutionId: institution.id,
          programmeId: input.programmeId,
          year: input.year ?? null,
          period: input.period ?? null,
        },
        transaction,
      );
    }
    await writeSecurityAuditEvent(transaction, {
      actorId: user.id,
      tenantId: institution.id,
      action: 'user.onboarding.completed',
      entityType: 'user',
      entityId: user.id,
      requestId,
    });
  });

  await mirrorUserRoleMetadataToClerk(clerkUserId, user.role, institution.id);

  revalidatePath('/student');
  revalidatePath('/student/courses');
  return {
    success: true,
    institutionName: institution.name,
    clerkOrgId: institution.clerkOrgId || null,
    enrolledCount,
  };
}

/**
 * Sync a user's Prisma role to their Clerk org membership.
 * Useful when a role was changed outside the app (e.g., Prisma Studio).
 */
export async function syncUserRoleToClerk(clerkId: string) {
  const adminUser = await requireAdmin();
  await requireSameInstitution(adminUser, clerkId);

  const user = await prisma.user.findUnique({
    where: { clerkId },
    include: {
      institution: { select: { clerkOrgId: true } },
    },
  });

  if (!user) throw new Error('User not found');

  const clerkOrgRole = APP_ROLE_TO_CLERK[user.role];
  if (!clerkOrgRole) {
    throw new Error(`No Clerk role mapping for ${user.role}`);
  }

  let synced = false;

  // Sync to institution org
  if (user.institution?.clerkOrgId) {
    const result = await updateUserClerkOrgRole(
      user.clerkId,
      user.institution.clerkOrgId,
      clerkOrgRole,
    );
    if (result.success) synced = true;
  }

  // Sync to user's active org if different
  const activeOrgId = user.clerkOrgId;
  if (activeOrgId && activeOrgId !== user.institution?.clerkOrgId) {
    const result = await updateUserClerkOrgRole(user.clerkId, activeOrgId, clerkOrgRole);
    if (result.success) synced = true;
  }

  // If no orgs were found, still return success (user may not have an org yet)
  return { success: true, role: user.role, synced };
}
