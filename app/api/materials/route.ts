import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createRateLimit, releaseDailyQuota, reserveDailyQuota } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { listVisibleMaterials } from '@/lib/materials/catalog';
import { authorizeMaterialUpload } from '@/lib/materials/permissions';
import { getMaterialDailyQuota } from '@/lib/materials/quota';
import {
  externalMaterialCreateSchema,
  getAllowlistedEmbedUrl,
  materialListQuerySchema,
} from '@/lib/materials/schemas';

const externalLinkLimiter = createRateLimit({ maxRequests: 10, windowMs: 60_000, prefix: 'material-link' });
const ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];
const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams;
  const query = materialListQuerySchema.safeParse({
    q: search.get('q') ?? '',
    type: search.get('type') ?? undefined,
    courseId: search.get('courseId') ?? undefined,
    programmeId: search.get('programmeId') ?? undefined,
    year: search.get('year') ?? undefined,
    tag: search.get('tag') ?? undefined,
    sort: search.get('sort') ?? 'recent',
    page: search.get('page') ?? '1',
    limit: search.get('limit') ?? '12',
  });
  if (!query.success) return NextResponse.json({ error: 'Invalid material filters.' }, { status: 400, headers: noStoreHeaders });

  try {
    const auth = await getAuthUser();
    const catalog = await listVisibleMaterials(auth?.user ?? null, query.data);
    return NextResponse.json(catalog, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Materials could not be loaded.' }, { status: 503, headers: noStoreHeaders });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthUser(ROLES);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isSafeInteger(contentLength) && contentLength > 16 * 1024) {
    return NextResponse.json({ error: 'Request is too large.' }, { status: 413, headers: noStoreHeaders });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = externalMaterialCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid external material metadata.', details: parsed.error.issues }, { status: 400, headers: noStoreHeaders });
  }

  let quotaReserved = false;
  try {
    const rateLimit = await externalLinkLimiter(auth.user.clerkId);
    if (!rateLimit.allowed) return NextResponse.json({ error: 'Too many material submissions.' }, { status: 429, headers: noStoreHeaders });

    const input = parsed.data;
    const permission = await authorizeMaterialUpload(auth.user, input);
    if (!permission.allowed) return NextResponse.json({ error: permission.reason }, { status: 403, headers: noStoreHeaders });

    const roleQuota = getMaterialDailyQuota(auth.user.role);
    const quota = await reserveDailyQuota(auth.user.clerkId, 1, {
      maxBytes: roleQuota.maxDailyBytes,
      maxFiles: roleQuota.maxDailyFiles,
    });
    if (!quota.allowed) return NextResponse.json({ error: 'Your daily submission limit has been reached.' }, { status: 429, headers: noStoreHeaders });
    quotaReserved = true;

    const embedUrl = getAllowlistedEmbedUrl(input.externalUrl);
    if (!embedUrl) return NextResponse.json({ error: 'Video link is not supported.' }, { status: 400, headers: noStoreHeaders });

    let verifiedTutorCanPublish = false;
    if (auth.user.role === 'TUTOR' && auth.user.isVerifiedTutor && input.courseId && permission.institutionId) {
      const verifiedTutor = await prisma.tutor.findFirst({
        where: {
          userId: auth.user.id,
          institutionId: permission.institutionId,
          isActive: true,
          isVerified: true,
          OR: [
            { primaryCourses: { some: { id: input.courseId } } },
            { specialties: { some: { courseId: input.courseId } } },
          ],
        },
        select: { id: true },
      });
      verifiedTutorCanPublish = Boolean(verifiedTutor);
    }
    const autoPublish = ['LECTURER', 'ADMIN', 'SUPER_ADMIN'].includes(auth.user.role) || verifiedTutorCanPublish;
    const publicationTime = autoPublish ? new Date() : null;

    const created = await prisma.$transaction(async (transaction) => {
      const material = await transaction.material.create({
        data: {
          title: input.title,
          description: input.description ?? null,
          type: input.type,
          status: autoPublish ? 'PUBLISHED' : 'PENDING_REVIEW',
          visibility: input.visibility,
          uploaderId: auth.user.clerkId,
          institutionId: permission.institutionId,
          programmeId: permission.programmeId,
          courseId: input.courseId ?? null,
          year: input.year ?? null,
          week: input.week ?? null,
          externalUrl: embedUrl,
          rightsToShare: true,
          ...(autoPublish ? { reviewedById: auth.user.clerkId, reviewedAt: publicationTime, publishedAt: publicationTime } : {}),
        },
      });

      if (input.visibility === 'SELECTED_STUDENTS') {
        await transaction.materialSelectedStudent.createMany({
          data: [...new Set(input.selectedStudentIds)].map((studentId) => ({
            materialId: material.id,
            studentId,
            institutionId: permission.institutionId,
          })),
        });
      }

      for (const tagName of [...new Set(input.tags.map((tag) => tag.toLocaleLowerCase()))]) {
        let tag = await transaction.tag.findFirst({
          where: { institutionId: permission.institutionId, normalized: tagName },
          select: { id: true },
        });
        if (!tag) {
          tag = await transaction.tag.create({
            data: { name: tagName, normalized: tagName, institutionId: permission.institutionId },
            select: { id: true },
          });
        }
        await transaction.materialTag.create({
          data: { materialId: material.id, tagId: tag.id, institutionId: permission.institutionId },
        });
      }

      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: permission.institutionId,
        action: 'material.upload.created',
        entityType: 'material',
        entityId: material.id,
      });
      if (autoPublish) {
        await writeSecurityAuditEvent(transaction, {
          actorId: auth.user.clerkId,
          tenantId: permission.institutionId,
          action: 'material.approved',
          entityType: 'material',
          entityId: material.id,
        });
      }
      return { id: material.id, status: material.status };
    });

    return NextResponse.json(created, { status: 201, headers: noStoreHeaders });
  } catch {
    if (quotaReserved) {
      try {
        await releaseDailyQuota(auth.user.clerkId, 1);
      } catch {
        // Keep the reservation rather than risk bypassing quotas.
      }
    }
    return NextResponse.json({ error: 'External material could not be submitted.' }, { status: 503, headers: noStoreHeaders });
  }
}