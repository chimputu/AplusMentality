export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  LectureSlidesBrowser,
  type LectureSlideItem,
} from '@/components/lecture-slides/LectureSlidesBrowser';

export default async function LecturerLectureSlidesPage() {
  const { userId } = await requireAuth(['LECTURER']);

  let slidesData: LectureSlideItem[] = [];
  try {
    const raw = await prisma.lectureSlide.findMany({
      where: { createdBy: userId },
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
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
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
      createdAt: s.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error('[LecturerLectureSlides] Failed to fetch slides:', err);
  }

  return (
    <LectureSlidesBrowser
      title="Lecture Slides"
      initialSlides={slidesData}
      fetchFromApi={false}
    />
  );
}
