import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { listVisibleMaterials } from '@/lib/materials/catalog';
import { materialListQuerySchema } from '@/lib/materials/schemas';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

// GET: Public search across published courses, verified tutors, universities, and programmes;
// authenticated users additionally search tenant-scoped past papers, slides, videos, announcements, and materials.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q')?.trim() || '';

    if (!q || q.length < 2 || q.length > 200) {
      return NextResponse.json({ results: [] }, { headers: noStoreHeaders });
    }

    const auth = await getAuthUser();

    // Public catalog queries — strictly non-sensitive, published/verified/active records only
    const [publicTutors, universities, programmes] = await Promise.all([
      prisma.tutor.findMany({
        where: {
          isVerified: true,
          isActive: true,
          OR: [
            { fullName: { contains: q, mode: 'insensitive' } },
            { bio: { contains: q, mode: 'insensitive' } },
            { institution: { name: { contains: q, mode: 'insensitive' } } },
            { programme: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true,
          fullName: true,
          bio: true,
          mode: true,
          institution: { select: { name: true, shortName: true } },
          programme: { select: { name: true } },
        },
        take: 10,
      }),
      prisma.university.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { shortName: { contains: q, mode: 'insensitive' } },
            { city: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          name: true,
          shortName: true,
          slug: true,
          city: true,
          description: true,
        },
        take: 10,
      }),
      prisma.programme.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { shortName: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          name: true,
          shortName: true,
          code: true,
          institution: { select: { name: true, slug: true } },
        },
        take: 10,
      }),
    ]);

    const formatPublicResults = () => [
      ...publicTutors.map((t) => ({
        type: 'tutor',
        id: t.id,
        title: t.fullName,
        description:
          t.bio ||
          [t.programme?.name, t.institution?.shortName || t.institution?.name, t.mode]
            .filter(Boolean)
            .join(' · ') ||
          'Verified tutor',
        href: auth ? `/student/tutors/${t.id}` : '/for-tutors',
      })),
      ...universities.map((u) => ({
        type: 'university',
        id: u.id,
        title: u.shortName ? `${u.name} (${u.shortName})` : u.name,
        description: u.description || u.city || 'Partner university',
        href: `/universities/${u.slug}`,
      })),
      ...programmes.map((p) => ({
        type: 'programme',
        id: p.id,
        title: p.code ? `${p.name} — Code: ${p.code}` : p.name,
        description: p.institution?.name || 'Academic programme',
        href: p.institution?.slug ? `/universities/${p.institution.slug}` : '/universities',
      })),
    ];

    // Signed-out visitors: return safe public catalog results only (published courses, tutors, universities, programmes)
    if (!auth) {
      const publicCourses = await prisma.course.findMany({
        where: {
          isPublished: true,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, code: true, description: true },
        take: 10,
      });

      const results = [
        ...publicCourses.map((c) => ({
          type: 'course',
          ...c,
          href: `/courses`,
        })),
        ...formatPublicResults(),
      ];

      return NextResponse.json({ results }, { headers: noStoreHeaders });
    }

    // Authenticated users: tenant-scoped private resources + public catalog
    const role = auth.role;
    const institutionId = auth.user.institutionId;
    const isSuperAdmin = role === 'SUPER_ADMIN';
    const isAdmin = role === 'ADMIN' || isSuperAdmin;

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

    const rolePrefix = isAdmin ? '/admin' : role === 'LECTURER' ? '/lecturer' : role === 'TUTOR' ? '/tutor' : '/student';
    const results = [
      ...courses.map((c) => ({ type: 'course', ...c, href: `${rolePrefix}/courses/${c.id}` })),
      ...formatPublicResults(),
      ...pastPapers.map((p) => ({ type: 'pastPaper', ...p, href: `${rolePrefix}/past-papers` })),
      ...slides.map((s) => ({ type: 'lectureSlide', ...s, href: `${rolePrefix}/lecture-slides` })),
      ...videos.map((v) => ({ type: 'video', ...v, href: `${rolePrefix}/videos` })),
      ...announcements.map((a) => ({ type: 'announcement', ...a, href: `${rolePrefix}/announcements` })),
      ...materials.items.map((material) => ({
        ...material,
        type: 'material',
        href: role === 'TUTOR' ? '/tutor/videos' : `${rolePrefix}/materials`,
      })),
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
