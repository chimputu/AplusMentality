'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Loader2,
  BookOpen,
  Video,
  Presentation,
  FileQuestion,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import ConfirmModal from '@/components/ui/confirm-modal';
import {
  LessonMaterialModal,
  type LessonMaterialModalKind,
} from '@/components/lesson/lesson-material-modal';

interface ContentOption {
  id: string;
  title: string;
  description?: string | null;
}

interface CreateLessonFormProps {
  moduleId: string;
  courseId?: string;
  courseCode?: string | null;
  programmeId?: string | null;
  institutionId?: string | null;
  year?: number | null;
  period?: string | null;
  lessonId?: string;
  /** Route prefix to redirect back to after saving/deleting (default '/admin') */
  basePath?: string;
  initialData?: {
    title: string;
    description: string | null;
    order: number;
    videoId?: string | null;
    slidesId?: string | null;
    quizId?: string | null;
    meetingUrl?: string | null;
  };
  isEditing?: boolean;
}

const addActionClassName =
  'inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary cursor-pointer';

export default function CreateLessonForm({
  moduleId,
  courseId,
  courseCode,
  programmeId,
  institutionId,
  year,
  period,
  lessonId,
  basePath = '/admin',
  initialData,
  isEditing = false,
}: CreateLessonFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [modalKind, setModalKind] = useState<LessonMaterialModalKind | null>(null);
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    order: initialData?.order || 0,
    videoId: initialData?.videoId || '',
    slidesId: initialData?.slidesId || '',
    quizId: initialData?.quizId || '',
    meetingUrl: initialData?.meetingUrl || '',
  });

  // Fetch available content (scoped to course when courseId is provided)
  const [videos, setVideos] = useState<ContentOption[]>([]);
  const [quizzes, setQuizzes] = useState<ContentOption[]>([]);
  const [slides, setSlides] = useState<ContentOption[]>([]);
  const [loadingContent, setLoadingContent] = useState(true);

  const fetchContent = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingContent(true);
    try {
      const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
      const [videosRes, quizzesRes, slidesRes] = await Promise.all([
        fetch(`/api/videos${qs}`),
        fetch(`/api/quizzes${qs}`),
        fetch(`/api/lecture-slides${qs}`),
      ]);
      const [videosData, quizzesData, slidesData] = await Promise.all([
        videosRes.ok ? videosRes.json() : [],
        quizzesRes.ok ? quizzesRes.json() : [],
        slidesRes.ok ? slidesRes.json() : [],
      ]);
      setVideos(Array.isArray(videosData) ? videosData : []);
      setQuizzes(Array.isArray(quizzesData) ? quizzesData : []);
      setSlides(Array.isArray(slidesData) ? slidesData : []);
    } catch (error) {
      console.error('Failed to fetch content:', error);
    } finally {
      setLoadingContent(false);
    }
  }, [courseId]);

  useEffect(() => {
    let active = true;
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    Promise.all([
      fetch(`/api/videos${qs}`).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/quizzes${qs}`).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/lecture-slides${qs}`).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([videosData, quizzesData, slidesData]) => {
        if (!active) return;
        setVideos(Array.isArray(videosData) ? videosData : []);
        setQuizzes(Array.isArray(quizzesData) ? quizzesData : []);
        setSlides(Array.isArray(slidesData) ? slidesData : []);
      })
      .catch((error) => {
        console.error('Failed to fetch content:', error);
      })
      .finally(() => {
        if (active) setLoadingContent(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = '/api/lessons';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = isEditing
        ? { id: lessonId, ...formData }
        : { ...formData, moduleId };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const targetCourseId = courseId || (() => {
          const parts = window.location.pathname.split('/');
          const courseIdx = parts.indexOf('courses');
          return courseIdx >= 0 ? parts[courseIdx + 1] : '';
        })();
        router.push(targetCourseId ? `${basePath}/courses/${targetCourseId}` : `${basePath}/courses`);
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || `Failed to ${isEditing ? 'update' : 'create'} lesson`);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!lessonId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/lessons?id=${encodeURIComponent(lessonId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('Lesson deleted');
        setShowDeleteConfirm(false);
        const targetCourseId = courseId || (() => {
          const parts = window.location.pathname.split('/');
          const courseIdx = parts.indexOf('courses');
          return courseIdx >= 0 ? parts[courseIdx + 1] : '';
        })();
        router.push(targetCourseId ? `${basePath}/courses/${targetCourseId}` : `${basePath}/courses`);
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete lesson');
      }
    } catch (error) {
      console.error('Delete lesson error:', error);
      toast.error('An error occurred');
    } finally {
      setDeleting(false);
    }
  };

  const handleMaterialCreated = (
    kind: LessonMaterialModalKind,
    created: ContentOption,
  ) => {
    setModalKind(null);
    if (kind === 'slides') {
      setSlides((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setFormData((prev) => ({ ...prev, slidesId: created.id }));
    } else if (kind === 'video') {
      setVideos((prev) => [created, ...prev.filter((v) => v.id !== created.id)]);
      setFormData((prev) => ({ ...prev, videoId: created.id }));
    } else if (kind === 'quiz') {
      setQuizzes((prev) => [created, ...prev.filter((q) => q.id !== created.id)]);
      setFormData((prev) => ({ ...prev, quizId: created.id }));
    }
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-5 max-w-prose">
      {/* Title */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Lesson Title *
        </label>
        <Input
          className="w-full"
          type="text"
          placeholder="e.g., What is a Mole?"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          required
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Description
        </label>
        <Textarea
          className="w-full resize-none"
          placeholder="Lesson description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
        />
      </div>

      {/* Order */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Lesson Order
        </label>
        <Input
          className="w-full"
          type="number"
          min="0"
          placeholder="0"
          value={formData.order}
          onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Lessons are displayed in ascending order (0, 1, 2, ...)
        </p>
      </div>

      {/* Online Meeting Link (Google Meet / Zoom) */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Online Meeting Link (optional)
        </label>
        <Input
          className="w-full"
          type="url"
          placeholder="https://meet.google.com/abc-defg-hij"
          value={formData.meetingUrl}
          onChange={(e) => setFormData({ ...formData, meetingUrl: e.target.value })}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Add a Google Meet or Zoom link if you are teaching this lesson live online. Students will see a Join button.
        </p>
      </div>

      {/* Lesson Materials — Lecture Slides, Documents, Videos, Quiz */}
      <div className="border-t border-border pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Lesson Materials</h3>
            <p className="text-xs text-muted-foreground">
              Attach lecture slides, documents, videos, or a quiz to this lesson.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchContent(true)}
            disabled={loadingContent}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingContent ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Lecture Slides & Documents */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="lesson-slides" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Presentation className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Lecture Slides
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setModalKind('slides')}
                className={addActionClassName}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Slides
              </button>
              <button
                type="button"
                onClick={() => setModalKind('document')}
                className={addActionClassName}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Add Document
              </button>
            </div>
          </div>
          <select
            id="lesson-slides"
            value={formData.slidesId}
            onChange={(e) => setFormData({ ...formData, slidesId: e.target.value })}
            className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
            disabled={loadingContent}
          >
            <option value="">None</option>
            {slides.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} {s.description ? `– ${s.description}` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Video */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="lesson-video" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Video className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Video
            </label>
            <button
              type="button"
              onClick={() => setModalKind('video')}
              className={addActionClassName}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Video
            </button>
          </div>
          <select
            id="lesson-video"
            value={formData.videoId}
            onChange={(e) => setFormData({ ...formData, videoId: e.target.value })}
            className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
            disabled={loadingContent}
          >
            <option value="">None</option>
            {videos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title} {v.description ? `– ${v.description}` : ''}
              </option>
            ))}
          </select>
          {loadingContent && <p className="text-xs text-muted-foreground">Loading videos…</p>}
        </div>

        {/* Quiz */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="lesson-quiz" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <FileQuestion className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Quiz
            </label>
            <button
              type="button"
              onClick={() => setModalKind('quiz')}
              className={addActionClassName}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Quiz
            </button>
          </div>
          <select
            id="lesson-quiz"
            value={formData.quizId}
            onChange={(e) => setFormData({ ...formData, quizId: e.target.value })}
            className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
            disabled={loadingContent}
          >
            <option value="">None</option>
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} {q.description ? `– ${q.description}` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button variant="default" size="lg" className="w-full sm:flex-1" type="submit" disabled={loading || deleting}>
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {isEditing ? 'Updating Lesson...' : 'Creating Lesson...'}
            </>
          ) : (
            <>
              <BookOpen className="w-5 h-5" />
              {isEditing ? 'Update Lesson' : 'Create Lesson'}
            </>
          )}
        </Button>
        {isEditing && lessonId && (
          <Button
            variant="destructive"
            size="lg"
            type="button"
            disabled={loading || deleting}
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full sm:w-auto"
          >
            <Trash2 className="w-4 h-4" />
            Delete Lesson
          </Button>
        )}
      </div>
    </form>

    {isEditing && lessonId && (
      <ConfirmModal
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete lesson?"
        description={`Are you sure you want to delete "${formData.title || 'this lesson'}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => void handleDelete()}
        confirmButtonDisabled={deleting}
      />
    )}

    {modalKind && (
      <LessonMaterialModal
        kind={modalKind}
        courseId={courseId}
        courseCode={courseCode}
        programmeId={programmeId}
        institutionId={institutionId}
        year={year}
        period={period}
        onClose={() => setModalKind(null)}
        onCreated={handleMaterialCreated}
      />
    )}
    </>
  );
}