import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { listVisibleMaterials } from '@/lib/materials/catalog';
import { materialListQuerySchema } from '@/lib/materials/schemas';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

// GET: Search across courses, past papers, lecture slides, videos, and announcements
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q')?.trim() || '';

    if (!q || q.length < 2 || q.length > 200) {
      return NextResponse.json({ results: [] }, { headers: noStoreHeaders });
    }

    // SECURITY: Require authentication for search to enforce tenant isolation
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ results: [] }, { headers: noStoreHeaders });
    }

    const role = auth.role;
    const institutionId = auth.user.institutionId;
    const isSuperAdmin = role === 'SUPER_ADMIN';
    const isAdmin = role === 'ADMIN' || isSuperAdmin;

    // Build institution scope filter for non-super-admin users
    // ADMIN can only search within their own institution
    // Students can only search within their own institution
    const institutionFilter = isSuperAdmin
      ? {}
      : institutionId
        ? { programme: { institutionId } }
        : { id: { in: [] } };
    const resourceCourseFilter = isSuperAdmin
      ? {}
      : institutionId
        ? { programme: { institutionId } }
        : { programme: { institutionId: { in: [] } } };
    const announcementInstitutionFilter = isSuperAdmin
      ? {}
      : { OR: [{ institutionId: null }, ...(institutionId ? [{ institutionId }] : [])] };

    const materialFilters = materialListQuerySchema.parse({ q: q.slice(0, 120), page: 1, limit: 10 });
    const [courses, pastPapers, slides, videos, announcements, materials] = await Promise.all([
      // Courses
      prisma.course.findMany({
        where: {
          ...institutionFilter,
          ...(isAdmin ? {} : { isPublished: true }),
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, code: true, description: true },
        take: 10,
      }),
      // Past papers
      prisma.pastPaper.findMany({
        where: {
          course: { ...resourceCourseFilter },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, description: true, year: true },
        take: 10,
      }),
      // Lecture slides
      prisma.lectureSlide.findMany({
        where: {
          course: { ...resourceCourseFilter },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, description: true },
        take: 10,
      }),
      // Videos
      prisma.video.findMany({
        where: {
          course: { ...resourceCourseFilter },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, description: true },
        take: 10,
      }),
      // Announcements
      prisma.announcement.findMany({
        where: {
          ...announcementInstitutionFilter,
          AND: [{
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { content: { contains: q, mode: 'insensitive' } },
            ],
          }],
        },
        select: { id: true, title: true, content: true, createdAt: true },
        take: 10,
      }),
      listVisibleMaterials(auth.user, materialFilters),
    ]);

    const results = [
      ...courses.map((c) => ({ type: 'course', ...c })),
      ...pastPapers.map((p) => ({ type: 'pastPaper', ...p })),
      ...slides.map((s) => ({ type: 'lectureSlide', ...s })),
      ...videos.map((v) => ({ type: 'video', ...v })),
      ...announcements.map((a) => ({ type: 'announcement', ...a })),
      ...materials.items.map((material) => ({ ...material, type: 'material' })),
    ];

    return NextResponse.json({ results }, { headers: noStoreHeaders });
  } catch (error: unknown) {
    console.error('GET /api/search error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Search failed' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
