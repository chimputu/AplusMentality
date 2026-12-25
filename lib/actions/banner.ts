'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath, updateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z, ZodError } from 'zod';
import { BannerVariant, BannerPlacement, BannerScope, type Prisma } from '../../generated/prisma/client';
import type { OrgScope } from '@/lib/auth/org-scope';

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
  return user;
}

async function requireAdminWithOrgFallback(): Promise<{
  admin: Awaited<ReturnType<typeof requireAdmin>>;
  scope: OrgScope;
}> {
  const admin = await requireAdmin();

  // SUPER_ADMIN has institutionId = null and belongs to no Clerk organization.
  if (admin.role === 'SUPER_ADMIN') {
    return {
      admin,
      scope: {
        userId: admin.id,
        clerkUserId: admin.clerkId,
        clerkOrgId: '',
        institutionId: '',
        institutionName: '',
        orgRole: '',
        appRole: 'SUPER_ADMIN',
        isSuperAdmin: true,
        year: null,
        period: null,
      },
    };
  }

  // ADMIN is strictly scoped to their DB institutionId (missing Clerk orgId never blocks).
  if (!admin.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }

  const inst = await prisma.university.findUnique({
    where: { id: admin.institutionId },
    select: { id: true, name: true, clerkOrgId: true },
  });

  return {
    admin,
    scope: {
      userId: admin.id,
      clerkUserId: admin.clerkId,
      clerkOrgId: inst?.clerkOrgId ?? admin.clerkOrgId ?? '',
      institutionId: admin.institutionId,
      institutionName: inst?.name ?? '',
      orgRole: admin.clerkOrgRole ?? 'org:admin',
      appRole: 'ADMIN',
      isSuperAdmin: false,
      year: admin.year,
      period: admin.period,
    },
  };
}

// ============================================
// Schemas
// ============================================

const bannerBaseSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  message: z.string().min(3, 'Message must be at least 3 characters'),
  ctaLabel: z.string().optional(),
  // Only https URLs or site-relative paths — never javascript:/data:/vbscript: (stored-XSS on click).
  ctaUrl: z.string().refine(
    (v) => v === '' || v.startsWith('/') || /^https:\/\/[^\s]+$/i.test(v),
    { message: 'CTA URL must be an https URL or a site-relative path' }
  ).optional(),
  imageUrl: z.string().refine(
    (v) => v === '' || v.startsWith('/') || /^https:\/\/[^\s]+$/i.test(v),
    { message: 'Image URL must be an https URL or a site-relative path' }
  ).optional(),
  variant: z.nativeEnum(BannerVariant),
  placement: z.nativeEnum(BannerPlacement),
  startsAt: z.string().datetime().or(z.date()),
  endsAt: z.string().datetime().or(z.date()).optional().nullable(),
  isActive: z.boolean().default(true),
  priority: z.number().int().default(0),

  // Multi-institution targeting
  scope: z.nativeEnum(BannerScope).default('SPECIFIC'),
  institutionIds: z.array(z.string()).default([]),
});

const createBannerSchema = bannerBaseSchema
  .refine(
    (data) => data.scope !== 'SPECIFIC' || data.institutionIds.length > 0,
    { message: 'Select at least one institution when scope is SPECIFIC', path: ['institutionIds'] }
  )
  .refine(
    (data) => {
      if (!data.endsAt) return true;
      const start = new Date(data.startsAt).getTime();
      const end = new Date(data.endsAt).getTime();
      return end >= start;
    },
    { message: 'End date must be on or after the start date', path: ['endsAt'] }
  );

const updateBannerSchema = bannerBaseSchema.partial();

// ============================================
// Server Actions
// ============================================

export async function listBanners(filters?: {
  institutionId?: string | null;
  placement?: BannerPlacement;
  isActive?: boolean;
  scope?: BannerScope;
}) {
  const { admin, scope } = await requireAdminWithOrgFallback();

  const where: Prisma.BannerWhereInput = {};

  // ADMIN is scoped to their institution; SUPER_ADMIN sees all
  if (!scope.isSuperAdmin) {
    where.OR = [
      // Banners with no institution filter (GLOBAL/ALL scope)
      { scope: 'GLOBAL' },
      { scope: 'ALL' },
      ...(scope.institutionId
        ? [
            // Banners targeting this admin's institution
            {
              scope: 'SPECIFIC' as const,
              targets: { some: { institutionId: scope.institutionId } },
            },
            // Legacy banners linked directly to this institution
            { institutionId: scope.institutionId },
          ]
        : []),
    ];
  }

  if (filters?.placement) {
    where.placement = filters.placement;
  }
  if (filters?.isActive !== undefined) {
    where.isActive = filters.isActive;
  }
  if (filters?.scope) {
    where.scope = filters.scope;
  }

  const banners = await prisma.banner.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { startsAt: 'desc' }],
    include: {
      institution: {
        select: {
          id: true,
          name: true,
        },
      },
      targets: {
        include: {
          institution: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  return banners.map((b) => ({
    ...b,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt?.toISOString() ?? null,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
    targets: b.targets.map((t) => ({
      id: t.id,
      institutionId: t.institutionId,
      institution: t.institution,
    })),
  }));
}

export async function getActiveBanners(
  placement: 'HOMEPAGE' | 'DASHBOARD',
  institutionId?: string | null
) {
  const now = new Date();

  const where: Prisma.BannerWhereInput = {
    AND: [
      { isActive: true },
      { startsAt: { lte: now } },
      {
        OR: [
          { endsAt: null },
          { endsAt: { gte: now } },
        ],
      },
      {
        OR: [
          { placement },
          { placement: 'BOTH' },
        ],
      },
    ],
  };

  // Scope-based filtering:
  // - Platform Owner (GLOBAL) banners are visible to everyone (authenticated and unauthenticated).
  // - ALL banners are visible to logged-in users across all universities.
  // - SPECIFIC banners are ONLY visible inside the dashboard (never on public HOMEPAGE)
  //   to users belonging to the targeted institution.
  const andClauses = where.AND as Prisma.BannerWhereInput[];
  if (placement === 'HOMEPAGE') {
    andClauses.push(
      institutionId
        ? { OR: [{ scope: 'GLOBAL' }, { scope: 'ALL' }] }
        : { scope: 'GLOBAL' }
    );
  } else if (institutionId) {
    andClauses.push({
      OR: [
        { scope: 'GLOBAL' },
        { scope: 'ALL' },
        {
          scope: 'SPECIFIC',
          targets: { some: { institutionId } },
        },
        {
          scope: 'SPECIFIC',
          institutionId,
        },
      ],
    });
  } else {
    andClauses.push({
      OR: [
        { scope: 'GLOBAL' },
        { scope: 'ALL' },
      ],
    });
  }

  const banners = await prisma.banner.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { startsAt: 'desc' }],
    include: {
      institution: {
        select: {
          id: true,
          name: true,
        },
      },
      targets: {
        include: {
          institution: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  return banners.map((b) => ({
    id: b.id,
    title: b.title,
    message: b.message,
    ctaLabel: b.ctaLabel,
    ctaUrl: b.ctaUrl,
    imageUrl: b.imageUrl,
    variant: b.variant,
    placement: b.placement,
    scope: b.scope,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt?.toISOString() ?? null,
    priority: b.priority,
    institution: b.institution,
    targets: b.targets.map((t) => t.institution),
  }));
}

export async function createBanner(rawInput: unknown) {
  try {
    const { admin, scope } = await requireAdminWithOrgFallback();

    const input = createBannerSchema.parse(rawInput);

    // GLOBAL/ALL banners and public HOMEPAGE/BOTH placements are platform-wide: SUPER_ADMIN only.
    if (!scope.isSuperAdmin) {
      if (input.scope === 'GLOBAL' || input.scope === 'ALL') {
        return { success: false, error: 'Only super admins can create global banners' };
      }
      if (input.placement === 'HOMEPAGE' || input.placement === 'BOTH') {
        return { success: false, error: 'University admins can only post banners inside their university dashboard' };
      }
    }

    // ADMIN can only target their own institution; SUPER_ADMIN (whose institutionId is null) can target any explicit institutionIds.
    let targetInstitutionIds = input.institutionIds;
    if (!scope.isSuperAdmin && input.scope === 'SPECIFIC') {
      const allowedIds = input.institutionIds.filter((id) => id === scope.institutionId);
      if (allowedIds.length === 0) {
        return { success: false, error: 'Can only create banners for your institution' };
      }
      targetInstitutionIds = allowedIds;
    }

    const startsAt = typeof input.startsAt === 'string' ? new Date(input.startsAt) : input.startsAt;
    const endsAt = input.endsAt
      ? typeof input.endsAt === 'string'
        ? new Date(input.endsAt)
        : input.endsAt
      : null;

    // Determine institutionId for backward compat
    const institutionId =
      input.scope === 'SPECIFIC' && targetInstitutionIds.length === 1
        ? targetInstitutionIds[0]
        : null;

    const banner = await prisma.banner.create({
      data: {
        title: input.title,
        message: input.message,
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        imageUrl: input.imageUrl,
        variant: input.variant,
        placement: input.placement,
        scope: input.scope,
        startsAt,
        endsAt,
        isActive: input.isActive,
        priority: input.priority,
        institutionId,
        ...(input.scope === 'SPECIFIC' && targetInstitutionIds.length > 0
          ? {
              targets: {
                create: targetInstitutionIds.map((instId) => ({
                  institutionId: instId,
                })),
              },
            }
          : {}),
      },
      include: {
        targets: true,
      },
    });

    revalidatePath('/');
    revalidatePath('/dashboard');
    revalidatePath('/admin/banners');
    updateTag('banners');

    return { success: true, bannerId: banner.id };
  } catch (err) {
    if (err instanceof ZodError) {
      const message = err.issues[0]?.message || 'Invalid form data';
      return { success: false, error: message };
    }
    // Give a user-friendly message for the "Institution not found" case
    // that might slip through (e.g. non-super-admin)
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg.includes('Institution not found')) {
      console.error('[createBanner] Institution lookup failed:', errMsg);
      return {
        success: false,
        error: 'Your university profile is not fully synced. Please contact support.',
      };
    }
    console.error('[createBanner] Server error:', err);
    return { success: false, error: 'Failed to create banner' };
  }
}

export async function updateBanner(id: string, rawInput: unknown) {
  try {
    const { admin, scope } = await requireAdminWithOrgFallback();

    const input = updateBannerSchema.parse(rawInput);

    const existing = await prisma.banner.findUnique({ where: { id }, include: { targets: true } });
    if (!existing) {
      return { success: false, error: 'Banner not found' };
    }

    // ADMIN can only update banners for their own institution. GLOBAL/ALL banners are
    // platform-wide and SUPER_ADMIN-only — institution admins may not edit them or
    // convert a SPECIFIC banner into one.
    if (!scope.isSuperAdmin) {
      if (existing.scope === 'GLOBAL' || existing.scope === 'ALL'
        || input.scope === 'GLOBAL' || input.scope === 'ALL') {
        return { success: false, error: 'Only super admins can modify global banners' };
      }
      if (input.placement === 'HOMEPAGE' || input.placement === 'BOTH') {
        return { success: false, error: 'University admins can only post banners inside their university dashboard' };
      }
      const bannerTargetsOwnOrg =
        existing.institutionId === scope.institutionId;

      // Also check if any target matches the admin's institution
      const hasTargetMatch = existing.targets?.some(
        (t) => t.institutionId === scope.institutionId
      );

      if (!bannerTargetsOwnOrg && !hasTargetMatch) {
        return { success: false, error: 'Can only update banners for your institution' };
      }
    }

    const updatedInstitutionIds =
      !scope.isSuperAdmin && input.scope === 'SPECIFIC' && input.institutionIds
        ? input.institutionIds.filter((instId) => instId === scope.institutionId)
        : input.institutionIds;

    const startsAt = input.startsAt
      ? typeof input.startsAt === 'string'
        ? new Date(input.startsAt)
        : input.startsAt
      : undefined;

    const endsAt = input.endsAt !== undefined
      ? input.endsAt === null
        ? null
        : typeof input.endsAt === 'string'
          ? new Date(input.endsAt)
          : input.endsAt
      : undefined;

    const effectiveStartsAt = startsAt ?? existing.startsAt;
    const effectiveEndsAt = endsAt !== undefined ? endsAt : existing.endsAt;
    if (effectiveEndsAt && effectiveEndsAt.getTime() < effectiveStartsAt.getTime()) {
      return { success: false, error: 'End date must be on or after the start date' };
    }

    // Determine institutionId for backward compat
    const institutionId =
      input.scope !== undefined && input.scope === 'SPECIFIC' && updatedInstitutionIds && updatedInstitutionIds.length === 1
        ? updatedInstitutionIds[0]
        : undefined;

    const banner = await prisma.banner.update({
      where: { id },
      data: {
        title: input.title,
        message: input.message,
        ctaLabel: input.ctaLabel,
        ctaUrl: input.ctaUrl,
        imageUrl: input.imageUrl,
        variant: input.variant,
        placement: input.placement,
        scope: input.scope,
        startsAt,
        endsAt,
        isActive: input.isActive,
        priority: input.priority,
        institutionId,
      },
    });

    // Handle targets update
    if (input.scope === 'SPECIFIC' && updatedInstitutionIds) {
      // Delete existing targets
      await prisma.bannerTarget.deleteMany({ where: { bannerId: id } });
      // Create new targets
      if (updatedInstitutionIds.length > 0) {
        await prisma.bannerTarget.createMany({
          data: updatedInstitutionIds.map((instId) => ({
            bannerId: id,
            institutionId: instId,
          })),
        });
      }
    } else if (input.scope === 'GLOBAL' || input.scope === 'ALL') {
      // Delete all targets when switching to GLOBAL or ALL
      await prisma.bannerTarget.deleteMany({ where: { bannerId: id } });
    }

    revalidatePath('/');
    revalidatePath('/dashboard');
    revalidatePath('/admin/banners');
    updateTag('banners');

    return { success: true, bannerId: banner.id };
  } catch (err) {
    if (err instanceof ZodError) {
      const message = err.issues[0]?.message || 'Invalid form data';
      return { success: false, error: message };
    }
    console.error('[updateBanner] Server error:', err);
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg.includes('Institution not found')) {
      return { success: false, error: 'Your university profile is not fully synced. Please contact support.' };
    }
    return { success: false, error: 'Failed to update banner' };
  }
}

export async function deleteBanner(id: string) {
  const { admin, scope } = await requireAdminWithOrgFallback();

  const existing = await prisma.banner.findUnique({ where: { id }, include: { targets: true } });
  if (!existing) {
    return { success: false, error: 'Banner not found' };
  }

  // ADMIN can only delete banners for their own institution; GLOBAL/ALL are SUPER_ADMIN-only.
  if (!scope.isSuperAdmin) {
    if (existing.scope === 'GLOBAL' || existing.scope === 'ALL') {
      return { success: false, error: 'Only super admins can delete global banners' };
    }
    const bannerTargetsOwnOrg =
      existing.institutionId === scope.institutionId ||
      existing.targets?.some((t) => t.institutionId === scope.institutionId);

    if (!bannerTargetsOwnOrg) {
      return { success: false, error: 'Can only delete banners for your institution' };
    }
  }

  await prisma.banner.delete({ where: { id } });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/admin/banners');
  updateTag('banners');

  return { success: true };
}

export async function toggleBannerActive(id: string) {
  const { admin, scope } = await requireAdminWithOrgFallback();

  const existing = await prisma.banner.findUnique({ where: { id }, include: { targets: true } });
  if (!existing) {
    return { success: false, error: 'Banner not found' };
  }

  // ADMIN can only toggle banners for their own institution; GLOBAL/ALL are SUPER_ADMIN-only.
  if (!scope.isSuperAdmin) {
    if (existing.scope === 'GLOBAL' || existing.scope === 'ALL') {
      return { success: false, error: 'Only super admins can toggle global banners' };
    }
    const bannerTargetsOwnOrg =
      existing.institutionId === scope.institutionId ||
      existing.targets?.some((t) => t.institutionId === scope.institutionId);

    if (!bannerTargetsOwnOrg) {
      return { success: false, error: 'Can only toggle banners for your institution' };
    }
  }

  await prisma.banner.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/admin/banners');
  updateTag('banners');

  return { success: true, isActive: !existing.isActive };
}

/**
 * Fetch the single active GLOBAL announcement with the highest priority.
 * Used by the StickyBanner in DashboardLayout to show site-wide announcements.
 * Returns null when no active announcement exists.
 */
export async function getActiveGlobalAnnouncement(institutionId?: string | null) {
  try {
    const now = new Date();

    const andClauses: Prisma.BannerWhereInput[] = [
      {
        OR: [
          { endsAt: null },
          { endsAt: { gte: now } },
        ],
      },
      {
        OR: [
          { placement: 'DASHBOARD' },
          { placement: 'BOTH' },
        ],
      },
    ];

    const where: Prisma.BannerWhereInput = institutionId
      ? {
          isActive: true,
          startsAt: { lte: now },
          AND: [
            ...andClauses,
            {
              OR: [
                { scope: 'GLOBAL' },
                { scope: 'ALL' },
                { scope: 'SPECIFIC', targets: { some: { institutionId } } },
                { scope: 'SPECIFIC', institutionId },
              ],
            },
          ],
        }
      : {
          scope: 'GLOBAL',
          isActive: true,
          startsAt: { lte: now },
          AND: andClauses,
        };

    const banner = await prisma.banner.findFirst({
      where,
      orderBy: [{ priority: 'desc' }, { startsAt: 'desc' }],
    });

    if (!banner) return null;

    return {
      id: banner.id,
      title: banner.title,
      message: banner.message,
      ctaLabel: banner.ctaLabel,
      ctaUrl: banner.ctaUrl,
      imageUrl: banner.imageUrl,
      variant: banner.variant,
      priority: banner.priority,
    };
  } catch (err) {
    console.error('[getActiveGlobalAnnouncement] Failed to fetch announcement:', err);
    return null;
  }
}
