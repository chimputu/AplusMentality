export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PastPapersBrowser, type PastPaperItem } from '@/components/past-papers/PastPapersBrowser';

export default async function LecturerPastPapersPage() {
  const { userId } = await requireAuth(['LECTURER']);

  let papersData: PastPaperItem[] = [];
  try {
    const raw = await prisma.pastPaper.findMany({
      where: { createdBy: userId },
      include: {
        course: {
          select: { id: true, code: true, title: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    papersData = raw.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      courseCode: p.courseCode,
      year: p.year,
      semester: p.semester,
      category: p.category,
      fileUrl: p.fileUrl,
      fileType: p.fileType,
      source: 'past_paper',
      course: p.course,
      createdAt: p.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error('[LecturerPastPapers] Failed to fetch papers:', err);
  }

  return (
    <PastPapersBrowser
      title="My Past Papers"
      subtitle="Select a category card to view past papers and tutorial sheets you have uploaded"
      initialPapers={papersData}
      fetchFromApi={false}
      uploadHref="/admin/past-papers/create"
      uploadLabel="Upload Paper"
    />
  );
}
