export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseResourceScopeWhere } from '@/lib/auth/scope';
import { PastPapersBrowser, type PastPaperItem } from '@/components/past-papers/PastPapersBrowser';

export default async function TutorPastPapersPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseResourceScopeWhere(scope);

  let papersData: PastPaperItem[] = [];
  try {
    const [rawPapers, rawTutorials] = await Promise.all([
      prisma.pastPaper.findMany({
        where,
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
          creator: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.tutorialSheet.findMany({
        where: where.course ? { course: where.course } : {},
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
        take: 100,
      }),
    ]);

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
    console.error('[TutorPastPapers] Failed to fetch past papers:', err);
  }

  return (
    <PastPapersBrowser
      title="Past Papers"
      initialPapers={papersData}
      fetchFromApi={false}
    />
  );
}
