export const dynamic = 'force-dynamic';

// app/(dashboard)/student/lessons/[id]/page.tsx
import { requireAuth } from '@/lib/auth';
import { getScopeContext, isResourceInScope } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import Link from 'next/link';
import { ArrowLeft, Video, Presentation, FileQuestion } from 'lucide-react';
import MarkLessonCompleteButton from '@/components/MarkLessonCompleteButton';
import SlideViewerButton from '@/components/SlideViewerButton';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Wraps a PDF URL with Google Docs Viewer for reliable inline display.
 * Works across all browsers — Windows, Mac, Android, iOS.
 */
function getGoogleDocsViewerUrl(fileUrl: string): string {
  const encoded = encodeURIComponent(fileUrl);
  return `https://docs.google.com/viewer?url=${encoded}&embedded=true`;
}

export default async function StudentLessonPage({ params }: PageProps) {
  const { userId } = await requireAuth(['STUDENT']);
  const { id } = await params;

  // SECURITY: Resolve user's academic scope to prevent IDOR
  const scope = await getScopeContext();

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      video: true,
      slides: true,
      quiz: true,
      module: {
        include: {
          course: {
            include: {
              enrollments: {
                where: { userId },
                select: { id: true, progress: true },
              },
              programme: { select: { institutionId: true } },
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    notFound();
  }

  const course = lesson.module.course;

  // SECURITY: Block if the course is not in the user's scope
  if (!isResourceInScope(scope, course.programme?.institutionId ?? null)) {
    notFound();
  }

  const enrollment = course.enrollments[0];

  if (!enrollment) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <h2 className="text-xl font-semibold text-foreground">
          Not Enrolled
        </h2>
        <p className="text-muted-foreground mt-2">
          You need to be enrolled in this course to access the lesson.
        </p>
        <Link
          href={`/student/courses/${course.id}`}
          className="inline-block mt-4 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
        >
          ← Back to Course
        </Link>
      </div>
    );
  }

  // Compute next lesson with error handling
  const courseWithModules = await (prisma.course.findUnique({
      where: { id: course.id },
      include: {
        modules: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    })).catch((err: unknown) => {
    console.error('[StudentLesson] Failed to fetch course modules:', err);
    return null;
  });

  let nextLessonId: string | null = null;

  if (courseWithModules) {
    const modules = courseWithModules.modules;
    const currentModule = modules.find((m) => m.id === lesson.moduleId);
    if (currentModule) {
      const lessons = currentModule.lessons;
      const currentIndex = lessons.findIndex((l) => l.id === lesson.id);
      if (currentIndex !== -1 && currentIndex + 1 < lessons.length) {
        nextLessonId = lessons[currentIndex + 1].id;
      } else {
        const moduleIndex = modules.findIndex((m) => m.id === lesson.moduleId);
        if (moduleIndex !== -1 && moduleIndex + 1 < modules.length) {
          const nextModule = modules[moduleIndex + 1];
          if (nextModule.lessons.length > 0) {
            nextLessonId = nextModule.lessons[0].id;
          }
        }
      }
    }
  }

  // Check completion with error handling
  const completion = await (prisma.lessonCompletion.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: lesson.id,
        },
      },
    })).catch((err: unknown) => {
    console.error('[StudentLesson] Failed to fetch completion:', err);
    return null;
  });
  const isCompleted = !!completion;

  function extractYouTubeId(url: string): string | null {
    const patterns = [
      /(?:youtube\.com\/watch\?v=)([\w-]+)/,
      /(?:youtu\.be\/)([\w-]+)/,
      /(?:youtube\.com\/embed\/)([\w-]+)/,
    ];
    for (const p of patterns) {
      const match = url.match(p);
      if (match) return match[1];
    }
    return null;
  }

  const videoId =
    lesson.video?.youtubeId || extractYouTubeId(lesson.video?.url || '');

  // YouTube embeds need an `origin` param or the player stalls black (Error 153).
  const requestHeaders = await headers();
  const embedHost = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? '';
  const embedProto =
    requestHeaders.get('x-forwarded-proto') ??
    (embedHost.startsWith('localhost') || embedHost.startsWith('127.0.0.1') ? 'http' : 'https');
  const embedOrigin = embedHost ? `${embedProto}://${embedHost}` : '';

  const hasSlides =
    lesson.slides && (lesson.slides.embedUrl || lesson.slides.fileUrl);

  // ⭐ Compute preview URL for slides — Google Docs Viewer for PDFs
  const slidePreviewUrl = lesson.slides?.embedUrl
    ? lesson.slides.embedUrl
    : lesson.slides?.fileUrl
      ? getGoogleDocsViewerUrl(lesson.slides.fileUrl)
      : '';

  const slideDownloadUrl = lesson.slides?.fileUrl || '';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back button */}
      <Link
        href={`/student/courses/${course.id}`}
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {course.title}
      </Link>

      {/* Lesson Header */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="px-2 py-0.5 bg-muted dark:bg-gray-700 rounded">
            {lesson.module.title}
          </span>
          <span>•</span>
          <span>Lesson {lesson.order + 1}</span>
        </div>
        <h1 className="text-2xl font-bold text-foreground mt-2">
          {lesson.title}
        </h1>
        {lesson.description && (
          <p className="text-muted-foreground dark:text-gray-300 mt-2">
            {lesson.description}
          </p>
        )}
      </div>

      {/* Lesson Content */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        {/* ============ ONLINE MEETING (GOOGLE MEET) ============ */}
        {lesson.meetingUrl && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Live Online Class</p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                Join the live session for this lesson via online meeting link.
              </p>
            </div>
            <a
              href={lesson.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-hover"
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              Join Online Class
            </a>
          </div>
        )}

        {/* ============ VIDEO ============ */}
        {lesson.video && (
          <div id="lesson-video" className="mb-6 scroll-mt-20">
            <div className="flex items-center gap-2 mb-3">
              <Video className="w-5 h-5 text-destructive" />
              <h2 className="text-lg font-semibold text-foreground">
                Video
              </h2>
            </div>
            <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
              {videoId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1${embedOrigin ? `&origin=${encodeURIComponent(embedOrigin)}` : ''}`}
                  title={lesson.video.title}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="absolute top-0 left-0 w-full h-full"
                />
              ) : (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={lesson.video.url}
                  className="w-full h-full"
                >
                  Your browser does not support the video tag.
                </video>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-sm text-muted-foreground truncate">
                {lesson.video.title}
              </p>
              {lesson.video.url && (
                <a
                  href={videoId ? `https://www.youtube.com/watch?v=${videoId}` : lesson.video.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 text-xs font-medium text-primary hover:underline"
                >
                  {videoId ? 'Watch on YouTube' : 'Open video'}
                </a>
              )}
            </div>
          </div>
        )}

        {/* ============ SLIDES ============ */}
        {hasSlides && (
          <div id="lesson-slides" className="mb-6 scroll-mt-20">
            <div className="flex items-center gap-2 mb-3">
              <Presentation className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">
                Lecture Slides
              </h2>
            </div>

            {/* Preview — Google Slides embed OR Google Docs Viewer */}
            {slidePreviewUrl && (
              <div className="relative w-full aspect-[4/3] bg-muted dark:bg-gray-700 rounded-lg overflow-hidden">
                <iframe
                  src={slidePreviewUrl}
                  title={lesson.slides!.title}
                  className="absolute top-0 left-0 w-full h-full"
                  allowFullScreen
                />
              </div>
            )}

            {/* Action buttons: View, Download, Watch Video, Attempt Quiz */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {lesson.slides!.fileUrl && (
                <SlideViewerButton
                  fileUrl={lesson.slides!.fileUrl}
                  title={lesson.slides!.title}
                  fileType={lesson.slides!.contentType}
                />
              )}
              {slideDownloadUrl && (
                <a
                  href={slideDownloadUrl}
                  download
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
                >
                  Download
                </a>
              )}
              {lesson.video ? (
                <a
                  href="#lesson-video"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  Watch Video
                </a>
              ) : lesson.slides!.videoUrl ? (
                <a
                  href={lesson.slides!.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  Watch Video
                </a>
              ) : null}
              {lesson.quiz && (
                <Link
                  href={`/student/quizzes/${lesson.quiz.id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition hover:bg-primary/15"
                >
                  <FileQuestion className="h-4 w-4" aria-hidden="true" />
                  Attempt Quiz
                </Link>
              )}
            </div>

            <p className="text-sm text-muted-foreground mt-2">
              {lesson.slides!.title}
            </p>
          </div>
        )}

        {/* ============ QUIZ ============ */}
        {lesson.quiz && (
          <div id="lesson-quiz" className="mb-6 scroll-mt-20">
            <div className="flex items-center gap-2 mb-3">
              <FileQuestion className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">
                Quiz
              </h2>
            </div>
            <div className="rounded-lg border border-border bg-muted/50 p-6 text-center">
              <p className="font-medium text-foreground mb-2">
                {lesson.quiz.title}
              </p>
              {lesson.quiz.description && (
                <p className="text-sm text-muted-foreground mb-4">
                  {lesson.quiz.description}
                </p>
              )}
              <Link
                href={`/student/quizzes/${lesson.quiz.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
              >
                <FileQuestion className="h-4 w-4" aria-hidden="true" />
                Attempt Quiz
              </Link>
            </div>
          </div>
        )}

        {/* ============ NO CONTENT ============ */}
        {!lesson.video && !hasSlides && !lesson.quiz && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-lg font-semibold text-foreground">
              No content yet
            </h3>
            <p className="text-muted-foreground text-sm mt-1">
              This lesson doesn&apos;t have any content attached yet.
            </p>
          </div>
        )}

        {/* ============ MARK COMPLETE ============ */}
        <div className="mt-6 pt-6 border-t border-border dark:border-border">
          <MarkLessonCompleteButton
            courseId={course.id}
            lessonId={lesson.id}
            nextLessonId={nextLessonId}
            isCompleted={isCompleted}
          />
        </div>
      </div>
    </div>
  );
}