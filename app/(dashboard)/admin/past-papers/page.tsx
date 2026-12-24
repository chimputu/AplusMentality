export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  PastPapersBrowser,
  type CourseOption,
  type PastPaperItem,
} from '@/components/past-papers/PastPapersBrowser';

export default async function AdminPastPapersPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  let papersData: PastPaperItem[] = [];
  let courseOptions: CourseOption[] = [];

  try {
    const scopeWhere =
      role === 'ADMIN' && user.institutionId
        ? { course: { programme: { institutionId: user.institutionId } } }
        : {};
    const courseWhere =
      role === 'ADMIN' && user.institutionId
        ? { programme: { institutionId: user.institutionId } }
        : {};

    const [rawPapers, rawTutorials, rawCourses] = await Promise.all([
      prisma.pastPaper.findMany({
        where: scopeWhere,
        include: {
          creator: { select: { name: true } },
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              description: true,
              programme: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tutorialSheet.findMany({
        where: scopeWhere,
        include: {
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              description: true,
              programme: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.course.findMany({
        where: courseWhere,
        select: {
          id: true,
          code: true,
          title: true,
          programme: { select: { name: true } },
        },
        orderBy: { code: 'asc' },
      }),
    ]);

    courseOptions = rawCourses.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      department: c.programme?.name ?? null,
    }));

    const normalizedPapers: PastPaperItem[] = rawPapers.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      courseCode: p.courseCode,
      courseId: p.courseId,
      year: p.year,
      semester: p.semester,
      category: p.category,
      fileUrl: p.fileUrl,
      fileType: p.fileType,
      source: 'past_paper',
      course: p.course,
      creator: p.creator,
      createdAt: p.createdAt.toISOString(),
    }));

    const normalizedTutorials: PastPaperItem[] = rawTutorials.map((sheet) => {
      const lowerUrl = sheet.url.toLowerCase();
      let fileType: string | null = null;
      if (lowerUrl.includes('.pdf')) fileType = 'pdf';
      else if (lowerUrl.includes('.docx')) fileType = 'docx';
      else if (lowerUrl.includes('.doc')) fileType = 'doc';
      else if (/\.(png|jpe?g|webp|gif|svg)/.test(lowerUrl)) fileType = 'image';

      return {
        id: `tutorial-${sheet.id}`,
        title: sheet.title,
        description: `Tutorial Sheet ${sheet.number}`,
        courseCode: sheet.course?.code ?? null,
        courseId: sheet.courseId,
        year: null,
        semester: null,
        category: 'tutorial_sheet',
        fileUrl: sheet.url,
        fileType,
        source: 'tutorial_sheet',
        course: sheet.course,
        creator: null,
        createdAt: sheet.createdAt.toISOString(),
      };
    });

    papersData = [...normalizedPapers, ...normalizedTutorials];
  } catch (err) {
    console.error('[AdminPastPapers] Failed to fetch papers:', err);
  }

  return (
    <PastPapersBrowser
      title="Past Papers"
      initialPapers={papersData}
      fetchFromApi={false}
      editable
      courseOptions={courseOptions}
    />
  );
}