export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseResourceScopeWhere } from '@/lib/auth/scope';
import {
  LectureSlidesBrowser,
  type LectureSlideItem,
} from '@/components/lecture-slides/LectureSlidesBrowser';

export default async function TutorLectureSlidesPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseResourceScopeWhere(scope);

  let slidesData: LectureSlideItem[] = [];
  try {
    const raw = await prisma.lectureSlide.findMany({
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
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });

    slidesData = raw.map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      embedUrl: s.embedUrl,
      fileUrl: s.fileUrl,
      contentType: s.contentType,
      slideCount: s.slideCount,
      thumbnailUrl: s.thumbnailUrl,
      videoId: s.videoId,
      videoUrl: s.videoUrl,
      order: s.order,
      category: s.category,
      courseId: s.courseId,
      course: s.course,
      creator: s.creator,
      createdAt: s.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error('[TutorLectureSlides] Failed to fetch slides:', err);
  }

  return (
    <LectureSlidesBrowser
      title="Lecture Slides"
      initialSlides={slidesData}
      fetchFromApi={false}
    />
  );
}
