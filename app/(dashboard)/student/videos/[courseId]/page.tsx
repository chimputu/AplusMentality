export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getVideosForCourse } from '@/lib/actions/video-course';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Video } from 'lucide-react';
import StudentVideoList from '@/components/StudentVideoList';

interface PageProps {
  params: Promise<{ courseId: string }>;
}

export default async function CourseVideoPage({ params }: PageProps) {
  await requireAuth(['STUDENT']);
  const { courseId } = await params;

  // Fetch course and videos via server action (includes IDOR protection)
  let result: Awaited<ReturnType<typeof getVideosForCourse>> = null;
  try {
    result = await getVideosForCourse(courseId);
  } catch (err) {
    console.error('[CourseVideoPage] Failed to fetch course videos:', err);
  }

  // Return 404 if course not found, not published, or belongs to another university
  if (!result) {
    notFound();
  }

  const { course, videos } = result;

  return (
    <div className="max-w-page mx-auto">
      <Link
        href="/student/videos"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Videos
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
            {course.code}
          </span>
          <h1 className="text-2xl font-bold text-foreground">
            {course.title}
          </h1>
        </div>
        <p className="text-muted-foreground text-sm mt-1">
          {videos.length} {videos.length === 1 ? 'video' : 'videos'} available
        </p>
      </div>

      {videos.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Video className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No videos yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Check back later for video content for this course.
          </p>
        </div>
      ) : (
        <StudentVideoList videos={videos} />
      )}
    </div>
  );
}
