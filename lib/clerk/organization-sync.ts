import { clerkClient } from '@clerk/nextjs/server';
import type { InstitutionType, LevelType, PeriodType } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { assertSafeClerkWriteEnv } from '@/lib/clerk/safety';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';

export interface ClerkOrganizationPayload {
  id: string;
  name?: string | null;
  slug?: string | null;
  image_url?: string | null;
  logo_url?: string | null;
  updated_at?: number | string | null;
  created_at?: number | string | null;
}

export interface CreateUniversityInput {
  name: string;
  slug: string;
  shortName?: string;
  type?: InstitutionType;
  description?: string;
  country?: string;
  province?: string;
  city?: string;
  website?: string;
  email?: string;
  phone?: string;
  logoUrl?: string;
  imageUrl?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  universityKind?: string | null;
  levelType?: LevelType;
  numLevels?: number;
  periodType?: PeriodType;
  numPeriods?: number;
  hasFaculties?: boolean;
  hasBranches?: boolean;
}

export interface UpdateUniversityInput {
  name?: string;
  slug?: string;
  shortName?: string;
  type?: InstitutionType;
  description?: string;
  country?: string;
  province?: string;
  city?: string;
  website?: string;
  email?: string;
  phone?: string;
  logoUrl?: string;
  imageUrl?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  universityKind?: string | null;
  levelType?: LevelType;
  numLevels?: number;
  periodType?: PeriodType;
  numPeriods?: number;
  hasFaculties?: boolean;
  hasBranches?: boolean;
  isActive?: boolean;
  isVerified?: boolean;
}

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `org-${Date.now()}`;
}

export function resolveEventTimestamp(
  rawTimestamp?: number | string | Date | null,
  fallbackMs?: number,
): Date {
  if (rawTimestamp instanceof Date && !Number.isNaN(rawTimestamp.getTime())) {
    return rawTimestamp;
  }
  if (typeof rawTimestamp === 'number' && Number.isFinite(rawTimestamp)) {
    // Handle both epoch seconds and epoch milliseconds
    return new Date(rawTimestamp < 1e12 ? rawTimestamp * 1000 : rawTimestamp);
  }
  if (typeof rawTimestamp === 'string' && rawTimestamp.trim()) {
    const asNumber = Number(rawTimestamp);
    if (Number.isFinite(asNumber)) {
      return new Date(asNumber < 1e12 ? asNumber * 1000 : asNumber);
    }
    const parsed = Date.parse(rawTimestamp);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed);
    }
  }
  return new Date(fallbackMs ?? Date.now());
}

function resolveLogoUrl(payload: ClerkOrganizationPayload): string | null {
  const url = payload.image_url ?? payload.logo_url ?? null;
  return url && url.trim() ? url.trim() : null;
}

const LEVEL_PREFIXES: Record<string, string> = {
  YEAR: 'Year',
  STAGE: 'Stage',
  PHASE: 'Phase',
  GRADE: 'Grade',
};

const PERIOD_PREFIXES: Record<string, string> = {
  SEMESTER: 'Semester',
  TERM: 'Term',
  TRIMESTER: 'Trimester',
  QUARTER: 'Quarter',
  BLOCK: 'Block',
};

interface AcademicStructureClient {
  academicLevel: {
    count: (args: { where: { institutionId: string } }) => Promise<number>;
    createMany: (args: { data: Array<{ institutionId: string; name: string; order: number }> }) => Promise<unknown>;
  };
  academicPeriod: {
    count: (args: { where: { institutionId: string } }) => Promise<number>;
    createMany: (args: { data: Array<{ institutionId: string; name: string; order: number; academicYear: number }> }) => Promise<unknown>;
  };
}

/**
 * Universities created from the Clerk dashboard (webhook/import) never went
 * through the app-side createInstitution flow, so they have no academic
 * levels/periods and student onboarding breaks ("No academic levels defined
 * yet"). Backfill the defaults (Year 1..4 / Semester 1..2 unless the row
 * says otherwise) whenever they are missing. Idempotent.
 */
async function ensureDefaultAcademicStructure(
  db: AcademicStructureClient,
  uni: { id: string; levelType: string; numLevels: number; periodType: string; numPeriods: number },
): Promise<void> {
  const [levelCount, periodCount] = await Promise.all([
    db.academicLevel.count({ where: { institutionId: uni.id } }),
    db.academicPeriod.count({ where: { institutionId: uni.id } }),
  ]);

  if (levelCount === 0) {
    const prefix = LEVEL_PREFIXES[uni.levelType] ?? 'Year';
    await db.academicLevel.createMany({
      data: Array.from({ length: uni.numLevels }, (_, i) => ({
        institutionId: uni.id,
        name: `${prefix} ${i + 1}`,
        order: i + 1,
      })),
    });
  }

  if (periodCount === 0) {
    const prefix = PERIOD_PREFIXES[uni.periodType] ?? 'Semester';
    const academicYear = new Date().getFullYear();
    await db.academicPeriod.createMany({
      data: Array.from({ length: uni.numPeriods }, (_, i) => ({
        institutionId: uni.id,
        name: `${prefix} ${i + 1}`,
        order: i + 1,
        academicYear,
      })),
    });
  }
}

/**
 * Some Clerk instances have organization slugs DISABLED: passing `slug` on
 * create/update is rejected (403 organization_slugs_disabled) and Clerk
 * auto-generates a suffixed slug instead. Detect that failure so callers can
 * retry without a slug. The DB `slug` stays canonical (app routing);
 * Clerk's generated slug is tracked in `clerkOrgSlug` only.
 */
export function isOrganizationSlugsDisabledError(err: unknown): boolean {
  const e = err as { errors?: Array<{ code?: string; message?: string }>; message?: string; code?: string } | null;
  if (!e) return false;
  if (e.code === 'organization_slugs_disabled') return true;
  const list = Array.isArray(e.errors) ? e.errors : [];
  if (list.some((x) => x.code === 'organization_slugs_disabled' || /slugs? (are )?not enabled|organization slugs/i.test(x.message ?? ''))) return true;
  return /organization_slugs_disabled|slugs? (are )?not enabled/i.test(e.message ?? '');
}

/**
 * Webhook: organization.created
 * - Upserts University by clerkOrgId (name, slug, logoUrl).
 * - New universities created from the Clerk dashboard start unverified (isVerified: false).
 * - Ignores events older than lastSyncedAt and skips writes when nothing changed (no sync loops).
 */
export async function syncOrganizationCreatedFromWebhook(
  payload: ClerkOrganizationPayload,
  eventTimestamp: Date,
  requestId?: string | null,
): Promise<{ action: 'created' | 'updated' | 'linked' | 'skipped'; universityId?: string }> {
  const clerkOrgId = payload.id;
  const name = payload.name?.trim() || payload.slug?.trim() || clerkOrgId;
  const slug = normalizeSlug(payload.slug?.trim() || name);
  const logoUrl = resolveLogoUrl(payload);

  const existingByOrgId = await prisma.university.findUnique({
    where: { clerkOrgId },
    select: {
      id: true,
      name: true,
      slug: true,
      clerkOrgSlug: true,
      logoUrl: true,
      archivedAt: true,
      lastSyncedAt: true,
      levelType: true,
      numLevels: true,
      periodType: true,
      numPeriods: true,
    },
  });

  if (existingByOrgId) {
    if (existingByOrgId.lastSyncedAt && eventTimestamp < existingByOrgId.lastSyncedAt) {
      return { action: 'skipped', universityId: existingByOrgId.id };
    }

    // DB slug is canonical (app routing); never overwrite it with Clerk's
    // slug (auto-generated/suffixed on slug-disabled instances).
    const unchanged =
      existingByOrgId.name === name &&
      existingByOrgId.clerkOrgSlug === slug &&
      (existingByOrgId.logoUrl ?? null) === logoUrl &&
      existingByOrgId.archivedAt === null;

    if (unchanged) {
      await ensureDefaultAcademicStructure(prisma, existingByOrgId);
      return { action: 'skipped', universityId: existingByOrgId.id };
    }

    await prisma.university.update({
      where: { id: existingByOrgId.id },
      data: {
        name,
        clerkOrgSlug: slug,
        logoUrl,
        archivedAt: null,
        isActive: true,
        lastSyncedAt: eventTimestamp,
      },
    });
    await ensureDefaultAcademicStructure(prisma, existingByOrgId);
    return { action: 'updated', universityId: existingByOrgId.id };
  }

  // Link to an existing unlinked university with matching slug if present
  const existingBySlug = await prisma.university.findUnique({
    where: { slug },
    select: {
      id: true,
      clerkOrgId: true,
      name: true,
      logoUrl: true,
      lastSyncedAt: true,
      levelType: true,
      numLevels: true,
      periodType: true,
      numPeriods: true,
    },
  });

  if (existingBySlug && !existingBySlug.clerkOrgId) {
    if (existingBySlug.lastSyncedAt && eventTimestamp < existingBySlug.lastSyncedAt) {
      return { action: 'skipped', universityId: existingBySlug.id };
    }
    await prisma.university.update({
      where: { id: existingBySlug.id },
      data: {
        clerkOrgId,
        clerkOrgSlug: slug,
        name,
        logoUrl,
        // Linking reactivates the row (previously this path left archived
        // rows hidden from every list filtered by archivedAt/isActive).
        archivedAt: null,
        isActive: true,
        lastSyncedAt: eventTimestamp,
      },
    });
    await ensureDefaultAcademicStructure(prisma, existingBySlug);
    return { action: 'linked', universityId: existingBySlug.id };
  }

  // Brand-new university created from Clerk Dashboard: starts unverified
  const uniqueSlug = existingBySlug ? `${slug}-${clerkOrgId.slice(-6).toLowerCase()}` : slug;
  const created = await prisma.$transaction(async (tx) => {
    const uni = await tx.university.create({
      data: {
        name,
        slug: uniqueSlug,
        clerkOrgId,
        clerkOrgSlug: slug,
        logoUrl,
        isActive: true,
        isVerified: false,
        archivedAt: null,
        lastSyncedAt: eventTimestamp,
      },
    });

    await ensureDefaultAcademicStructure(tx, uni);

    await writeAuditLog(tx, {
      actorId: 'system:clerk-webhook',
      action: 'university.created',
      targetType: 'university',
      targetId: uni.id,
      metadata: { clerkOrgId, name, slug: uniqueSlug, source: 'clerk-webhook' },
    });
    await writeSecurityAuditEvent(tx, {
      actorId: 'system:clerk-webhook',
      tenantId: uni.id,
      action: 'university.created',
      entityType: 'university',
      entityId: uni.id,
      requestId,
    });
    return uni;
  });

  return { action: 'created', universityId: created.id };
}

/**
 * Import every Clerk Organization into the database (SUPER_ADMIN action).
 *
 * Organizations created directly in the Clerk Dashboard only appear in the
 * app if the organization.created webhook was delivered and processed. When
 * it wasn't (wrong instance/secret, missed delivery), the org exists in
 * Clerk but has no University row and is invisible everywhere in the app.
 * This reconciles Clerk → DB by running each org through the same sync used
 * by the webhook (create/link/update + default levels/periods backfill).
 * Read-only towards Clerk; writes only to Postgres.
 */
export async function importClerkOrganizations(): Promise<{
  total: number;
  created: string[];
  linked: string[];
  updated: string[];
  skipped: number;
}> {
  const client = await clerkClient();
  const list = await client.organizations.getOrganizationList({ limit: 100 });
  const orgs = list.data ?? [];

  const created: string[] = [];
  const linked: string[] = [];
  const updated: string[] = [];
  let skipped = 0;

  for (const org of orgs) {
    const eventTimestamp = resolveEventTimestamp(org.updatedAt ?? org.createdAt ?? null);
    const result = await syncOrganizationCreatedFromWebhook(
      {
        id: org.id,
        name: org.name,
        slug: org.slug,
        image_url: org.imageUrl ?? null,
      },
      eventTimestamp,
    );
    if (result.action === 'created') created.push(org.name);
    else if (result.action === 'linked') linked.push(org.name);
    else if (result.action === 'updated') updated.push(org.name);
    else skipped++;
  }

  return { total: orgs.length, created, linked, updated, skipped };
}

/**
 * Webhook: organization.updated
 * - Writes ONLY if Clerk-owned values (name, slug, logoUrl, clerkOrgSlug) actually differ.
 * - Ignores events older than lastSyncedAt (order-tolerant; breaks sync loops).
 * - If the org does not exist in DB yet (out-of-order updated before created), upserts it.
 */
export async function syncOrganizationUpdatedFromWebhook(
  payload: ClerkOrganizationPayload,
  eventTimestamp: Date,
  requestId?: string | null,
): Promise<{ action: 'created' | 'updated' | 'linked' | 'skipped'; universityId?: string }> {
  const clerkOrgId = payload.id;
  const existing = await prisma.university.findUnique({
    where: { clerkOrgId },
    select: {
      id: true,
      name: true,
      slug: true,
      clerkOrgSlug: true,
      logoUrl: true,
      lastSyncedAt: true,
      levelType: true,
      numLevels: true,
      periodType: true,
      numPeriods: true,
    },
  });

  if (!existing) {
    return syncOrganizationCreatedFromWebhook(payload, eventTimestamp, requestId);
  }

  if (existing.lastSyncedAt && eventTimestamp < existing.lastSyncedAt) {
    return { action: 'skipped', universityId: existing.id };
  }

  const nextName = payload.name?.trim() || existing.name;
  const nextSlug = payload.slug?.trim() ? normalizeSlug(payload.slug) : existing.slug;
  const nextLogoUrl =
    payload.image_url !== undefined || payload.logo_url !== undefined
      ? resolveLogoUrl(payload)
      : existing.logoUrl;

  // DB slug stays canonical; Clerk's slug (auto-generated on slug-disabled
  // instances) is tracked in clerkOrgSlug only.
  const unchanged =
    existing.name === nextName &&
    existing.clerkOrgSlug === nextSlug &&
    (existing.logoUrl ?? null) === (nextLogoUrl ?? null);

  if (unchanged) {
    await ensureDefaultAcademicStructure(prisma, existing);
    return { action: 'skipped', universityId: existing.id };
  }

  await prisma.$transaction(async (tx) => {
    await tx.university.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        clerkOrgSlug: nextSlug,
        logoUrl: nextLogoUrl,
        lastSyncedAt: eventTimestamp,
      },
    });
    await ensureDefaultAcademicStructure(tx, existing);
    await writeAuditLog(tx, {
      actorId: 'system:clerk-webhook',
      action: 'university.updated',
      targetType: 'university',
      targetId: existing.id,
      metadata: {
        clerkOrgId,
        previous: { name: existing.name, slug: existing.slug, logoUrl: existing.logoUrl },
        next: { name: nextName, slug: nextSlug, logoUrl: nextLogoUrl },
      },
    });
  });

  return { action: 'updated', universityId: existing.id };
}

/**
 * Webhook: organization.deleted
 * - Soft-archives the University (sets archivedAt + isActive = false). NEVER hard-deletes.
 * - Revokes active OrganizationMembership records for display.
 * - Ignores events older than lastSyncedAt and already-archived records (idempotent).
 */
export async function syncOrganizationDeletedFromWebhook(
  clerkOrgId: string,
  eventTimestamp: Date,
  requestId?: string | null,
): Promise<{ action: 'archived' | 'skipped'; universityId?: string }> {
  const existing = await prisma.university.findUnique({
    where: { clerkOrgId },
    select: { id: true, archivedAt: true, lastSyncedAt: true },
  });

  if (!existing) {
    // Still revoke any dangling memberships for this org
    await prisma.organizationMembership.updateMany({
      where: { clerkOrgId, status: 'active' },
      data: { status: 'revoked', revokedAt: eventTimestamp },
    });
    return { action: 'skipped' };
  }

  if (existing.lastSyncedAt && eventTimestamp < existing.lastSyncedAt) {
    return { action: 'skipped', universityId: existing.id };
  }

  if (existing.archivedAt !== null) {
    return { action: 'skipped', universityId: existing.id };
  }

  await prisma.$transaction(async (tx) => {
    await tx.university.update({
      where: { id: existing.id },
      data: {
        archivedAt: eventTimestamp,
        isActive: false,
        lastSyncedAt: eventTimestamp,
      },
    });
    await tx.organizationMembership.updateMany({
      where: { clerkOrgId, status: 'active' },
      data: { status: 'revoked', revokedAt: eventTimestamp },
    });
    await writeAuditLog(tx, {
      actorId: 'system:clerk-webhook',
      action: 'university.archived',
      targetType: 'university',
      targetId: existing.id,
      metadata: { clerkOrgId, archivedAt: eventTimestamp.toISOString() },
    });
    await writeSecurityAuditEvent(tx, {
      actorId: 'system:clerk-webhook',
      tenantId: existing.id,
      action: 'university.archived',
      entityType: 'university',
      entityId: existing.id,
      requestId,
    });
  });

  return { action: 'archived', universityId: existing.id };
}

/**
 * Server action helper (SUPER_ADMIN only):
 * Creates the Clerk Organization FIRST, then saves the University row in Postgres.
 * If the Clerk call fails, NOTHING is saved locally.
 */
export async function createUniversityWithClerkOrg(
  input: CreateUniversityInput,
  actor: { id: string; role: string },
  requestId?: string | null,
) {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new Error('Unauthorized: Only SUPER_ADMIN can create universities.');
  }

  const slug = normalizeSlug(input.slug);
  const existing = await prisma.university.findUnique({ where: { slug }, select: { id: true } });
  if (existing) {
    throw new Error('Slug is already taken.');
  }

  assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
  const client = await clerkClient();

  // 1. Create Clerk Organization FIRST — if this throws, save nothing locally.
  // On slug-disabled instances Clerk rejects the slug param; retry name-only
  // and let Clerk generate its slug (stored in clerkOrgSlug, DB slug stays canonical).
  let clerkOrg;
  try {
    clerkOrg = await client.organizations.createOrganization({
      name: input.name.trim(),
      slug,
    });
  } catch (err) {
    if (!isOrganizationSlugsDisabledError(err)) throw err;
    clerkOrg = await client.organizations.createOrganization({
      name: input.name.trim(),
    });
  }

  const syncedAt = resolveEventTimestamp(clerkOrg.updatedAt ?? clerkOrg.createdAt ?? Date.now());

  // 2. Persist University in Postgres linked to clerkOrg.id
  const institution = await prisma.$transaction(async (tx) => {
    const created = await tx.university.create({
      data: {
        ...input,
        name: clerkOrg.name ?? input.name.trim(),
        slug,
        logoUrl: clerkOrg.imageUrl ?? input.logoUrl ?? null,
        clerkOrgId: clerkOrg.id,
        clerkOrgSlug: clerkOrg.slug ?? slug,
        archivedAt: null,
        lastSyncedAt: syncedAt,
      },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'university.created',
      targetType: 'university',
      targetId: created.id,
      metadata: { clerkOrgId: clerkOrg.id, name: created.name, slug: created.slug },
    });
    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: created.id,
      action: 'university.created',
      entityType: 'university',
      entityId: created.id,
      requestId,
    });

    return created;
  });

  return { institution, clerkOrg };
}

/**
 * Server action helper:
 * Clerk owns `name`, `slug`, and `logo` (`logoUrl`).
 * Writes name/slug/logo changes to Clerk FIRST and lets the Clerk webhook update those fields in Postgres.
 * If the Clerk call fails, saves NOTHING locally.
 * DB-owned fields (description, city, levels, periods, isVerified, etc.) are written locally only after Clerk succeeds.
 */
export async function updateUniversityWithClerkOrg(
  id: string,
  input: UpdateUniversityInput,
  actor: { id: string; role: string; institutionId: string | null },
  requestId?: string | null,
) {
  const existing = await prisma.university.findUnique({ where: { id } });
  if (!existing) {
    throw new Error('Institution not found');
  }

  if (actor.role === 'ADMIN' && existing.id !== actor.institutionId) {
    throw new Error('Unauthorized: You can only manage your own university.');
  }

  const clerkFieldsChanged =
    (input.name !== undefined && input.name !== existing.name) ||
    (input.slug !== undefined && normalizeSlug(input.slug) !== existing.slug) ||
    (input.logoUrl !== undefined && (input.logoUrl || null) !== (existing.logoUrl ?? null));

  if (clerkFieldsChanged && actor.role !== 'SUPER_ADMIN') {
    throw new Error('Unauthorized: Only SUPER_ADMIN can change university name, slug, or logo.');
  }

  // 1. Write Clerk-owned fields to Clerk FIRST; if Clerk fails, save nothing locally.
  let clerkUpdated = false;
  if (clerkFieldsChanged) {
    if (!existing.clerkOrgId) {
      throw new Error('University is not linked to a Clerk organization. Run backfill or sync first.');
    }
    assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
    const client = await clerkClient();

    const clerkPatch: { name?: string; slug?: string } = {};
    if (input.name !== undefined && input.name !== existing.name) {
      clerkPatch.name = input.name.trim();
    }
    if (input.slug !== undefined && normalizeSlug(input.slug) !== existing.slug) {
      clerkPatch.slug = normalizeSlug(input.slug);
    }

    if (Object.keys(clerkPatch).length > 0) {
      try {
        await client.organizations.updateOrganization(existing.clerkOrgId, clerkPatch);
      } catch (err) {
        // Slug-disabled instance: retry with name only (slug cannot be set).
        if (!isOrganizationSlugsDisabledError(err) || clerkPatch.slug === undefined) throw err;
        const { slug: _ignoredSlug, ...nameOnlyPatch } = clerkPatch;
        if (Object.keys(nameOnlyPatch).length > 0) {
          await client.organizations.updateOrganization(existing.clerkOrgId, nameOnlyPatch);
        }
      }
      clerkUpdated = true;
    }

    if (input.logoUrl !== undefined && (input.logoUrl || null) !== (existing.logoUrl ?? null)) {
      if (input.logoUrl) {
        // SSRF guard: https only, no credentials/localhost/private hosts, bounded fetch.
        let logoUrlObj: URL;
        try { logoUrlObj = new URL(input.logoUrl); } catch { throw new Error('Invalid logo URL.'); }
        const host = logoUrlObj.hostname.toLowerCase();
        const isPrivateHost = host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')
          || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|\[?::1\]?$)/.test(host)
          || host === '0.0.0.0';
        if (logoUrlObj.protocol !== 'https:' || logoUrlObj.username || logoUrlObj.password || isPrivateHost) {
          throw new Error('Logo URL must be a public https URL.');
        }
        const logoRes = await fetch(logoUrlObj, { redirect: 'error', signal: AbortSignal.timeout(10000) });
        if (!logoRes.ok) {
          throw new Error('Failed to fetch logo image for Clerk organization upload.');
        }
        if (Number(logoRes.headers.get('content-length') ?? 0) > 5 * 1024 * 1024) {
          throw new Error('Logo image is too large (max 5 MB).');
        }
        const blob = await logoRes.blob();
        if (blob.size > 5 * 1024 * 1024) throw new Error('Logo image is too large (max 5 MB).');
        await client.organizations.updateOrganizationLogo(existing.clerkOrgId, { file: blob });
        clerkUpdated = true;
      } else {
        await client.organizations.deleteOrganizationLogo(existing.clerkOrgId);
        clerkUpdated = true;
      }
    }
  }

  // 2. Write ONLY DB-owned fields locally; Clerk webhook will update name/slug/logoUrl in Postgres
  const { name: _omitName, slug: _omitSlug, logoUrl: _omitLogo, ...dbOwnedPatch } = input;
  const hasDbChanges = Object.values(dbOwnedPatch).some((v) => v !== undefined);

  const updated = await prisma.$transaction(async (tx) => {
    const saved = hasDbChanges
      ? await tx.university.update({
          where: { id },
          data: dbOwnedPatch,
        })
      : existing;

    if (hasDbChanges || clerkUpdated) {
      await writeAuditLog(tx, {
        actorId: actor.id,
        action: 'university.updated',
        targetType: 'university',
        targetId: id,
        metadata: {
          clerkUpdated,
          dbFieldsUpdated: Object.keys(dbOwnedPatch).filter(
            (k) => dbOwnedPatch[k as keyof typeof dbOwnedPatch] !== undefined,
          ),
        },
      });
      await writeSecurityAuditEvent(tx, {
        actorId: actor.id,
        tenantId: id,
        action: 'university.updated',
        entityType: 'university',
        entityId: id,
        requestId,
      });
    }

    return saved;
  });

  return { institution: updated, clerkUpdated };
}
