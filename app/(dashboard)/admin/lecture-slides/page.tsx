export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  LectureSlidesBrowser,
  type LectureSlideItem,
  type SlideCourseOption,
  type SlideVideoOption,
} from '@/components/lecture-slides/LectureSlidesBrowser';

export default async function AdminLectureSlidesPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  let slidesData: LectureSlideItem[] = [];
  let courseOptions: SlideCourseOption[] = [];
  let videoOptions: SlideVideoOption[] = [];

  try {
    const scopeWhere =
      role === 'ADMIN' && user.institutionId
        ? { course: { programme: { institutionId: user.institutionId } } }
        : {};
    const courseWhere =
      role === 'ADMIN' && user.institutionId
        ? { programme: { institutionId: user.institutionId } }
        : {};

    const [rawSlides, rawCourses, rawVideos] = await Promise.all([
      prisma.lectureSlide.findMany({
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
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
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
      prisma.video.findMany({
        where: scopeWhere,
        select: {
          id: true,
          title: true,
          url: true,
          youtubeId: true,
          thumbnail: true,
          duration: true,
          source: true,
          courseId: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    courseOptions = rawCourses.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      department: c.programme?.name ?? null,
    }));

    videoOptions = rawVideos.map((v) => ({
      id: v.id,
      title: v.title,
      url: v.url,
      youtubeId: v.youtubeId,
      thumbnail: v.thumbnail,
      duration: v.duration,
      source: v.source,
      courseId: v.courseId,
    }));

    slidesData = rawSlides.map((s) => ({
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
    console.error('[AdminLectureSlides] Failed to fetch slides:', err);
  }

  return (
    <LectureSlidesBrowser
      title="Lecture Slides"
      initialSlides={slidesData}
      fetchFromApi={false}
      editable
      courseOptions={courseOptions}
      videoOptions={videoOptions}
    />
  );
}