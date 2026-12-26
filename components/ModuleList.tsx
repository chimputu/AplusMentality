'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';
import {
  BookOpen,
  Edit,
  Trash2,
  Plus,
  Video,
  Presentation,
  FileQuestion,
  ChevronDown,
  ChevronRight,
  Eye,
  Download,
  ExternalLink,
  X,
} from 'lucide-react';
import { VideoPlayerModal, type CourseVideo } from '@/components/course-videos/video-player-modal';

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  order: number;
  meetingUrl?: string | null;
  video: Record<string, unknown> | null;
  slides: Record<string, unknown> | null;
  quiz: Record<string, unknown> | null;
}

interface Module {
  id: string;
  title: string;
  description: string | null;
  order: number;
  lessons: Lesson[];
}

interface ModuleListProps {
  modules: Module[];
  courseId: string;
  isAdmin?: boolean;
  /** Route prefix for module/lesson create & edit links (default '/admin') */
  basePath?: string;
  /** Override quiz link target (e.g. tutors preview quizzes) */
  quizBasePath?: string;
  quizLabel?: string;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function toCourseVideo(raw: Record<string, unknown>, fallbackTitle: string): CourseVideo {
  return {
    id: asString(raw.id) ?? fallbackTitle,
    title: asString(raw.title) ?? fallbackTitle,
    description: asString(raw.description),
    url: asString(raw.url) ?? '',
    youtubeId: asString(raw.youtubeId),
    thumbnail: asString(raw.thumbnail),
    duration: typeof raw.duration === 'number' ? raw.duration : null,
    source: asString(raw.source),
    order: typeof raw.order === 'number' ? raw.order : null,
  };
}

function getSlidePreviewUrl(slides: Record<string, unknown>): string | null {
  const embedUrl = asString(slides.embedUrl);
  if (embedUrl) return embedUrl;
  const fileUrl = asString(slides.fileUrl);
  if (fileUrl) return `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;
  return null;
}

export default function ModuleList({ modules, courseId, isAdmin = true, basePath = '/admin', quizBasePath, quizLabel }: ModuleListProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Module | null>(null);
  const [deletingLesson, setDeletingLesson] = useState<string | null>(null);
  const [pendingDeleteLesson, setPendingDeleteLesson] = useState<Lesson | null>(null);
  const [activeVideo, setActiveVideo] = useState<CourseVideo | null>(null);
  const [activeSlide, setActiveSlide] = useState<{ title: string; previewUrl: string; downloadUrl: string | null } | null>(null);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set(modules.map(m => m.id))
  );

  const toggleModule = (moduleId: string) => {
    const newExpanded = new Set(expandedModules);
    if (newExpanded.has(moduleId)) {
      newExpanded.delete(moduleId);
    } else {
      newExpanded.add(moduleId);
    }
    setExpandedModules(newExpanded);
  };

  const handleDelete = async (moduleId: string) => {
    setDeleting(moduleId);
    try {
      const res = await fetch(`/api/modules?id=${moduleId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete module');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('An error occurred');
    } finally {
      setDeleting(null);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    setDeletingLesson(lessonId);
    try {
      const res = await fetch(`/api/lessons?id=${encodeURIComponent(lessonId)}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Lesson deleted');
        setPendingDeleteLesson(null);
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete lesson');
      }
    } catch (error) {
      console.error('Delete lesson error:', error);
      toast.error('An error occurred');
    } finally {
      setDeletingLesson(null);
    }
  };

  if (modules.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/50 rounded-xl border border-border">
        <BookOpen className="w-16 h-16 text-foreground dark:text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground">No modules yet</h3>
        <p className="text-muted-foreground text-sm mt-1">
          {isAdmin ? 'Add your first module to this course.' : 'No modules available for this course.'}
        </p>
        {isAdmin && (
          <Link
            href={`${basePath}/courses/${courseId}/modules/create`}
            className="inline-block mt-4 bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover transition"
          >
            Add Module
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
    <div className="space-y-4">
      {modules.map((module) => {
        const isExpanded = expandedModules.has(module.id);
        const totalLessons = module.lessons.length;

        return (
          <div
            key={module.id}
            className="bg-card rounded-xl shadow-sm border border-border overflow-hidden hover:shadow-md transition"
          >
            {/* Module Header */}
            <div 
              className="p-4 cursor-pointer hover:bg-muted /50 transition flex items-center justify-between"
              onClick={() => toggleModule(module.id)}
            >
              <div className="flex items-center gap-3 flex-1">
                <button className="text-muted-foreground" aria-label={isExpanded ? `Collapse ${module.title}` : `Expand ${module.title}`}>
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5" />
                  ) : (
                    <ChevronRight className="w-5 h-5" />
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">
                    Module {module.order + 1}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded">
                    {totalLessons} {totalLessons === 1 ? 'lesson' : 'lessons'}
                  </span>
                </div>
                <h3 className="font-semibold text-foreground">
                  {module.title}
                </h3>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Link
                    href={`${basePath}/courses/${courseId}/modules/${module.id}/edit`}
                    className="p-1.5 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 rounded-lg hover:bg-primary-light dark:hover:bg-blue-900/30 transition"
                    title="Edit Module"
                  >
                    <Edit className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => setPendingDelete(module)}
                    disabled={deleting === module.id}
                    className="p-1.5 text-destructive hover:text-destructive dark:text-destructive dark:hover:text-red-300 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition disabled:opacity-50"
                    title="Delete Module"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Module Description */}
            {module.description && (
              <div className="px-4 pb-2 text-sm text-muted-foreground">
                {module.description}
              </div>
            )}

            {/* Lessons List */}
            {isExpanded && (
              <div className="border-t border-border">
                {module.lessons.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    No lessons yet
                    {isAdmin && (
                      <Link
                        href={`${basePath}/courses/${courseId}/modules/${module.id}/lessons/create`}
                        className="ml-2 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
                      >
                        Add Lesson →
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {module.lessons.map((lesson) => {
                      const slideDownloadUrl = lesson.slides ? asString(lesson.slides.fileUrl) : null;
                      const slidePreviewUrl = lesson.slides ? getSlidePreviewUrl(lesson.slides) : null;
                      const slideTitle = (lesson.slides ? asString(lesson.slides.title) : null) ?? lesson.title;
                      const quizId = lesson.quiz ? asString(lesson.quiz.id) : null;

                      return (
                        <div
                          key={lesson.id}
                          className="flex flex-col gap-2.5 p-3 hover:bg-muted/40 transition sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="text-sm text-muted-foreground shrink-0 tabular-nums">
                              {lesson.order + 1}.
                            </span>
                            <span className="text-sm font-medium text-foreground truncate">
                              {lesson.title}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                            {lesson.slides && slidePreviewUrl && (
                              <button
                                type="button"
                                onClick={() => setActiveSlide({ title: slideTitle, previewUrl: slidePreviewUrl, downloadUrl: slideDownloadUrl })}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition hover:bg-primary/15"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                View
                              </button>
                            )}
                            {slideDownloadUrl && (
                              <a
                                href={slideDownloadUrl}
                                download
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-muted"
                              >
                                <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                                Download
                              </a>
                            )}
                            {lesson.video && (
                              <button
                                type="button"
                                onClick={() => setActiveVideo(toCourseVideo(lesson.video!, lesson.title))}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition hover:bg-primary/90"
                              >
                                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                                Watch Video
                              </button>
                            )}
                            {lesson.quiz && quizId && (
                              <Link
                                href={quizBasePath ? `${quizBasePath}${quizId}` : isAdmin ? `/admin/quizzes/${quizId}/submissions` : `/student/quizzes/${quizId}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:border-primary/40 hover:text-primary"
                              >
                                <FileQuestion className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                                {quizLabel ?? (isAdmin ? 'Quiz' : 'Attempt Quiz')}
                              </Link>
                            )}
                            {lesson.meetingUrl && (
                              <a
                                href={lesson.meetingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary transition hover:bg-primary/10"
                              >
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                Join Meet
                              </a>
                            )}
                            {!lesson.video && !lesson.slides && !lesson.quiz && !lesson.meetingUrl && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                <Presentation className="h-3 w-3" aria-hidden="true" />
                                Empty
                              </span>
                            )}
                            {isAdmin && (
                              <div className="flex items-center gap-0.5 pl-1 border-l border-border">
                                <Link
                                  href={`${basePath}/lessons/${lesson.id}/edit`}
                                  className="rounded-lg p-1.5 text-primary transition hover:bg-primary/10"
                                  title="Edit Lesson"
                                  aria-label={`Edit ${lesson.title}`}
                                >
                                  <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteLesson(lesson)}
                                  disabled={deletingLesson === lesson.id}
                                  className="cursor-pointer rounded-lg p-1.5 text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
                                  title="Delete Lesson"
                                  aria-label={`Delete ${lesson.title}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add Lesson Button */}
                {isAdmin && (
                  <div className="p-3 border-t border-border">
                    <Link
                      href={`${basePath}/courses/${courseId}/modules/${module.id}/lessons/create`}
                      className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Add Lesson
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Add Module Button (Admin) */}
      {isAdmin && (
        <div className="text-center pt-2">
          <Link
            href={`${basePath}/courses/${courseId}/modules/create`}
            className="inline-flex items-center gap-2 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Add Module
          </Link>
        </div>
      )}
    </div>
    <ConfirmModal
      open={pendingDelete !== null}
      onOpenChange={(open) => {
        if (!open) setPendingDelete(null);
      }}
      title="Delete module?"
      description={
        pendingDelete
          ? `Are you sure you want to delete "${pendingDelete.title}" and all its lessons? This cannot be undone.`
          : ''
      }
      confirmLabel="Delete"
      variant="destructive"
      onConfirm={() => {
        if (pendingDelete) handleDelete(pendingDelete.id);
      }}
      confirmButtonDisabled={deleting !== null}
    />
    <ConfirmModal
      open={pendingDeleteLesson !== null}
      onOpenChange={(open) => {
        if (!open) setPendingDeleteLesson(null);
      }}
      title="Delete lesson?"
      description={
        pendingDeleteLesson
          ? `Are you sure you want to delete "${pendingDeleteLesson.title}"? This cannot be undone.`
          : ''
      }
      confirmLabel="Delete"
      variant="destructive"
      onConfirm={() => {
        if (pendingDeleteLesson) void handleDeleteLesson(pendingDeleteLesson.id);
      }}
      confirmButtonDisabled={deletingLesson !== null}
    />
    <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />

    {activeSlide && (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4"
        role="dialog"
        aria-modal="true"
        aria-label={activeSlide.title}
        onClick={() => setActiveSlide(null)}
      >
        <div
          className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 border-b border-border p-4">
            <h3 className="truncate text-base font-semibold text-foreground">{activeSlide.title}</h3>
            <div className="flex shrink-0 items-center gap-2">
              {activeSlide.downloadUrl && (
                <a
                  href={activeSlide.downloadUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveSlide(null)}
                aria-label="Close slide preview"
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="aspect-[4/3] w-full bg-muted">
            <iframe
              src={activeSlide.previewUrl}
              title={activeSlide.title}
              className="h-full w-full"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    )}
    </>
  );
}