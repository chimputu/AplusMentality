'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { InstitutionType, LevelType, PeriodType, type Prisma } from '../../generated/prisma/client';
import { createClerkOrg } from '@/lib/clerk-org';
import { assertPermission } from '@/lib/auth/permissions';
import { createInvitationByLink } from '@/lib/invitations/service';
import {
  createUniversityWithClerkOrg,
  updateUniversityWithClerkOrg,
  importClerkOrganizations,
} from '@/lib/clerk/organization-sync';
import { writeAuditLog } from '@/lib/security/audit';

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

async function requireSuperAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');

  // SUPER_ADMIN belongs to no Clerk organization; authorize strictly from DB role.
  if (user.role !== 'SUPER_ADMIN') {
    throw new Error('Unauthorized: Only the Platform Super Admin can perform this action.');
  }
  return user;
}

function getLevelPrefix(levelType: LevelType): string {
  switch (levelType) {
    case LevelType.YEAR: return 'Year';
    case LevelType.STAGE: return 'Stage';
    case LevelType.PHASE: return 'Phase';
    case LevelType.GRADE: return 'Grade';
  }
}

function getPeriodPrefix(periodType: PeriodType): string {
  switch (periodType) {
    case PeriodType.SEMESTER: return 'Semester';
    case PeriodType.TERM: return 'Term';
    case PeriodType.TRIMESTER: return 'Trimester';
    case PeriodType.QUARTER: return 'Quarter';
    case PeriodType.BLOCK: return 'Block';
  }
}

// ============================================
// Schemas
// ============================================

// Campus photo: absolute https URL or a local /public path (e.g. /unza.png).
const campusImageUrlSchema = z
  .union([z.string().url(), z.string().startsWith('/')])
  .optional()
  .nullable();

const createInstitutionSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
  shortName: z.string().optional(),
  type: z.nativeEnum(InstitutionType),
  description: z.string().optional(),
  country: z.string().optional(),
  province: z.string().optional(),
  city: z.string().optional(),
  website: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  logoUrl: z.string().optional(),
  imageUrl: campusImageUrlSchema,
  address: z.string().max(300).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  universityKind: z.string().max(60).optional().nullable(),
  levelType: z.nativeEnum(LevelType),
  numLevels: z.number().min(1).max(10),
  periodType: z.nativeEnum(PeriodType),
  numPeriods: z.number().min(1).max(12),
  hasFaculties: z.boolean().default(false),
  hasBranches: z.boolean().default(false),
});

const updateInstitutionSchema = z.object({
  name: z.string().min(3).optional(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens').optional(),
  shortName: z.string().optional(),
  type: z.nativeEnum(InstitutionType).optional(),
  description: z.string().optional(),
  country: z.string().optional(),
  province: z.string().optional(),
  city: z.string().optional(),
  website: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  logoUrl: z.string().optional(),
  imageUrl: campusImageUrlSchema,
  address: z.string().max(300).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  universityKind: z.string().max(60).optional().nullable(),
  levelType: z.nativeEnum(LevelType).optional(),
  numLevels: z.number().min(1).max(10).optional(),
  periodType: z.nativeEnum(PeriodType).optional(),
  numPeriods: z.number().min(1).max(12).optional(),
  hasFaculties: z.boolean().optional(),
  hasBranches: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isVerified: z.boolean().optional(),
});

// ============================================
// Server Actions
// ============================================

export async function createInstitution(rawInput: unknown) {
  const superAdmin = await requireSuperAdmin();

  const input = createInstitutionSchema.parse(rawInput);

  // Create Clerk Organization FIRST, then save University row locally.
  // If Clerk fails, nothing is saved locally.
  const { institution } = await createUniversityWithClerkOrg(
    input,
    { id: superAdmin.id, role: superAdmin.role },
  );

  // Auto-generate AcademicLevels
  const levelPrefix = getLevelPrefix(input.levelType);
  const levels = [];
  for (let i = 1; i <= input.numLevels; i++) {
    levels.push(
      prisma.academicLevel.create({
        data: { institutionId: institution.id, name: `${levelPrefix} ${i}`, order: i },
      })
    );
  }
  await Promise.all(levels);

  // Auto-generate AcademicPeriods
  const periodPrefix = getPeriodPrefix(input.periodType);
  const periods = [];
  for (let i = 1; i <= input.numPeriods; i++) {
    periods.push(
      prisma.academicPeriod.create({
        data: { institutionId: institution.id, name: `${periodPrefix} ${i}`, order: i, academicYear: 2025 },
      })
    );
  }
  await Promise.all(periods);

  revalidatePath('/admin/institutions');
  revalidatePath('/admin/organizations');

  return { success: true, institutionId: institution.id };
}

export async function updateInstitution(id: string, rawInput: unknown) {
  const adminUser = await requireAdmin();

  const input = updateInstitutionSchema.parse(rawInput);

  const institution = await prisma.university.findUnique({ where: { id } });
  if (!institution) throw new Error('Institution not found');

  // Detect structural changes
  const structuralChanged =
    input.levelType !== undefined && input.levelType !== institution.levelType ||
    input.numLevels !== undefined && input.numLevels !== institution.numLevels ||
    input.periodType !== undefined && input.periodType !== institution.periodType ||
    input.numPeriods !== undefined && input.numPeriods !== institution.numPeriods;

  // Clerk owns name/slug/logo: writes those to Clerk first (webhook updates DB);
  // DB-owned fields are saved locally only after Clerk succeeds.
  const { institution: updated } = await updateUniversityWithClerkOrg(
    id,
    input,
    { id: adminUser.id, role: adminUser.role, institutionId: adminUser.institutionId },
  );

  // Regenerate levels/periods if structural fields changed
  if (structuralChanged) {
    const currentLevelType = updated.levelType;
    const currentNumLevels = updated.numLevels;
    const currentPeriodType = updated.periodType;
    const currentNumPeriods = updated.numPeriods;

    // Delete existing
    await prisma.academicLevel.deleteMany({ where: { institutionId: id } });
    await prisma.academicPeriod.deleteMany({ where: { institutionId: id } });

    // Regenerate levels
    const levelPrefix = getLevelPrefix(currentLevelType);
    const levels = [];
    for (let i = 1; i <= currentNumLevels; i++) {
      levels.push(
        prisma.academicLevel.create({
          data: { institutionId: id, name: `${levelPrefix} ${i}`, order: i },
        })
      );
    }
    await Promise.all(levels);

    // Regenerate periods
    const periodPrefix = getPeriodPrefix(currentPeriodType);
    const periods = [];
    for (let i = 1; i <= currentNumPeriods; i++) {
      periods.push(
        prisma.academicPeriod.create({
          data: { institutionId: id, name: `${periodPrefix} ${i}`, order: i, academicYear: 2025 },
        })
      );
    }
    await Promise.all(periods);
  }

  revalidatePath('/admin/institutions');
  revalidatePath('/admin/institutions/[id]', 'page');

  return { success: true, institution: updated };
}

export async function deleteInstitution(id: string) {
  const superAdmin = await requireSuperAdmin();

  // Soft-archive instead of hard-deleting (preserves historical academic records)
  const archivedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.university.update({
      where: { id },
      data: { archivedAt, isActive: false },
    });
    await writeAuditLog(tx, {
      actorId: superAdmin.id,
      action: 'university.archived',
      targetType: 'university',
      targetId: id,
      metadata: { archivedAt: archivedAt.toISOString(), source: 'admin-action' },
    });
  });

  revalidatePath('/admin/institutions');

  return { success: true };
}

export async function toggleInstitutionActive(id: string) {
  const adminUser = await requireAdmin();

  const institution = await prisma.university.findUnique({ where: { id } });
  if (!institution) throw new Error('Institution not found');

  // Tenant isolation: ADMIN can only toggle their own institution
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && institution.id !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage your own university.');
  }

  const updated = await prisma.university.update({
    where: { id },
    data: { isActive: !institution.isActive },
  });

  revalidatePath('/admin/institutions');

  return { success: true, isActive: updated.isActive };
}

export async function toggleInstitutionVerified(id: string) {
  const superAdmin = await requireSuperAdmin();
  assertPermission(superAdmin, 'institution:verify');

  const institution = await prisma.university.findUnique({ where: { id } });
  if (!institution) throw new Error('Institution not found');

  const updated = await prisma.university.update({
    where: { id },
    data: { isVerified: !institution.isVerified },
  });

  revalidatePath('/admin/institutions');

  return { success: true, isVerified: updated.isVerified };
}

export async function listInstitutions(filters?: {
  type?: string;
  search?: string;
  isActive?: boolean;
}) {
  const adminUser = await requireAdmin();
  const where: Prisma.UniversityWhereInput = {};

  if (adminUser.role !== 'SUPER_ADMIN') {
    where.id = adminUser.institutionId!;
  }
  if (filters?.type) {
    where.type = filters.type as InstitutionType;
  }
  if (filters?.isActive !== undefined) {
    where.isActive = filters.isActive;
  }
  if (filters?.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { shortName: { contains: filters.search, mode: 'insensitive' } },
      { city: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const institutions = await prisma.university.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: {
          levels: true,
          periods: true,
          faculties: true,
          programmes: true,
          users: true,
        },
      },
    },
  });

  return institutions;
}

export async function getInstitution(id: string) {
  const adminUser = await requireAdmin();
  if (adminUser.role !== 'SUPER_ADMIN' && id !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only view your own university.');
  }

  const institution = await prisma.university.findUnique({
    where: { id },
    include: {
      levels: { orderBy: { order: 'asc' } },
      periods: { orderBy: { order: 'asc' } },
      faculties: { orderBy: { name: 'asc' } },
      programmes: {
        orderBy: { name: 'asc' },
        include: {
          faculty: true,
          branches: { orderBy: { name: 'asc' } },
        },
      },
      _count: {
        select: {
          programmes: true,
          users: true,
        },
      },
    },
  });

  return institution;
}

export async function updateInstitutionSlug(institutionId: string, slug: string) {
  const superAdmin = await requireSuperAdmin();

  const slugSchema = z.string().min(3).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens');
  const parsed = slugSchema.parse(slug);

  // Check uniqueness
  const existing = await prisma.university.findFirst({
    where: { slug: parsed, id: { not: institutionId } },
  });
  if (existing) throw new Error('Slug is already taken by another institution');

  // Clerk owns slug: write to Clerk first and let webhook update DB
  await updateUniversityWithClerkOrg(
    institutionId,
    { slug: parsed },
    { id: superAdmin.id, role: superAdmin.role, institutionId: superAdmin.institutionId },
  );

  revalidatePath('/admin/settings');
  return { success: true };
}

export async function updateUniversityJoinSlug(universityId: string, joinSlug: string) {
  const adminUser = await requireAdmin();

  // Tenant isolation: ADMIN can only update their own institution's join slug
  if (adminUser.role === 'ADMIN' && adminUser.institutionId && universityId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage your own university.');
  }

  const slugSchema = z.string().min(3).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens');
  const parsed = slugSchema.parse(joinSlug);

  // Check uniqueness against slug and joinSlug fields
  const existingInst = await prisma.university.findFirst({
    where: { slug: parsed, id: { not: universityId } },
  });
  if (existingInst) throw new Error('Slug is already taken by another institution');

  const existingUni = await prisma.university.findFirst({
    where: { joinSlug: parsed, id: { not: universityId } },
  });
  if (existingUni) throw new Error('Join slug is already taken by another institution');

  await prisma.university.update({
    where: { id: universityId },
    data: { joinSlug: parsed },
  });

  revalidatePath('/admin/settings');
  return { success: true };
}

export async function inviteAdmin(institutionId: string, emailAddress?: string) {
  const superAdmin = await requireSuperAdmin();
  assertPermission(superAdmin, 'admin:invite');

  const institution = await prisma.university.findUnique({ where: { id: institutionId } });
  if (!institution) throw new Error('Institution not found');
  if (institution.archivedAt || !institution.isActive) {
    throw new Error('Cannot invite an admin for an archived or inactive institution.');
  }

  // If email is provided, create an invitation via Clerk Invitations API + DB Invitation record
  if (emailAddress) {
    const result = await createInvitationByLink(
      {
        id: superAdmin.id,
        clerkId: superAdmin.clerkId,
        role: superAdmin.role,
        institutionId: superAdmin.institutionId,
      },
      {
        email: emailAddress,
        role: 'ADMIN',
        institutionId,
      },
    );
    return {
      success: true,
      invitationUrl: result.invitationUrl ?? '',
      emailSent: true,
      invitationId: result.invitation.id,
    };
  }

  // No email — generate a sign-up link with org slug pre-filled
  return {
    success: true,
    invitationUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/sign-up?org_slug=${institution.slug}`,
    emailSent: false,
  };
}

/**
 * Import organizations that exist in Clerk (e.g. created in the Clerk
 * Dashboard) but have no University row in the app because the
 * organization.created webhook never landed. SUPER_ADMIN only.
 * Opposite direction of syncOrganizationToClerk/syncAllOrgsToClerk.
 */
export async function importMissingClerkOrgs() {
  await requireSuperAdmin();

  const summary = await importClerkOrganizations();

  revalidatePath('/admin/organizations');
  revalidatePath('/admin/institutions');
  revalidatePath('/universities');

  return {
    success: true,
    message:
      `Clerk import complete: ${summary.created.length} created, ` +
      `${summary.linked.length} linked, ${summary.updated.length} updated, ` +
      `${summary.skipped} skipped (of ${summary.total} Clerk organizations).`,
    ...summary,
  };
}

export async function syncOrganizationToClerk(institutionId: string) {
  await requireSuperAdmin();

  const institution = await prisma.university.findUnique({ where: { id: institutionId } });
  if (!institution) throw new Error('Institution not found');

  // If already linked, this is a no-op
  if (institution.clerkOrgId) {
    return { success: true, message: 'Organization already linked to Clerk.', clerkOrgId: institution.clerkOrgId };
  }

  // Validate that the institution has a slug (required for Clerk org creation)
  if (!institution.slug) {
    throw new Error('Institution must have a slug before syncing with Clerk.');
  }

  // Create the Clerk organization
  const result = await createClerkOrg(institution.name, institution.slug);
  if (!result.success) {
    // If Clerk returns 409 (org already exists), try to find and link the existing org
    if (result.error && result.error.includes('409')) {
      const existingOrg = await fetch(`https://api.clerk.com/v1/organizations?limit=200`, {
        headers: {
          Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      });
      const existingData = (await existingOrg.json()) as { data?: Array<{ id: string; slug: string }> };
      const org = existingData.data?.find((o) => o.slug === institution.slug);
      if (org) {
        await prisma.university.update({
          where: { id: institutionId },
          data: { clerkOrgId: org.id, clerkOrgSlug: org.slug },
        });
        revalidatePath('/admin/organizations');
        return { success: true, message: 'Linked to existing Clerk organization.', clerkOrgId: org.id };
      }
    }
    throw new Error(`Failed to create organization: ${result.error}`);
  }

  // Update the institution with the new Clerk org ID
  if (result.orgId) {
    await prisma.university.update({
      where: { id: institutionId },
      data: { clerkOrgId: result.orgId, clerkOrgSlug: result.slug ?? institution.slug },
    });
  }

  revalidatePath('/admin/organizations');
  return { success: true, message: 'Organization synced with Clerk successfully.', clerkOrgId: result.orgId };
}

export async function syncAllOrgsToClerk() {
  await requireSuperAdmin();

  const unlinked = await prisma.university.findMany({
    where: { clerkOrgId: null },
    select: { id: true, name: true, slug: true },
  });

  if (unlinked.length === 0) {
    return { success: true, message: 'All institutions are already linked to Clerk.', synced: 0, failed: 0 };
  }

  let synced = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const institution of unlinked) {
    if (!institution.slug) {
      failed++;
      errors.push(`${institution.name}: Missing slug`);
      continue;
    }

    try {
      const result = await createClerkOrg(institution.name, institution.slug);
      if (!result.success) {
        if (result.alreadyExists || (result.error && result.error.includes('409'))) {
          const existingOrg = await fetch(`https://api.clerk.com/v1/organizations?limit=200`, {
            headers: {
              Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`,
              'Content-Type': 'application/json',
            },
          });
          const existingData = (await existingOrg.json()) as { data?: Array<{ id: string; slug: string }> };
          const org = existingData.data?.find((o) => o.slug === institution.slug);
          if (org) {
            await prisma.university.update({
              where: { id: institution.id },
              data: { clerkOrgId: org.id, clerkOrgSlug: org.slug },
            });
            synced++;
          } else {
            failed++;
            errors.push(`${institution.name}: Could not find existing Clerk org`);
          }
        } else {
          failed++;
          errors.push(`${institution.name}: ${result.error}`);
        }
      } else if (result.orgId) {
        await prisma.university.update({
          where: { id: institution.id },
          data: { clerkOrgId: result.orgId, clerkOrgSlug: result.slug ?? institution.slug },
        });
        synced++;
      }
    } catch (error) {
      failed++;
      errors.push(`${institution.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  revalidatePath('/admin/organizations');
  return {
    success: true,
    message: `Synced ${synced} institutions, ${failed} failed.`,
    synced,
    failed,
    errors,
  };
}
