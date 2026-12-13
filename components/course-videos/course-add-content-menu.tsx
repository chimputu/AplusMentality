'use client';

// "+ Add Content" dropdown for the admin course workspace. The
// Upload / Add Video item opens a modal that posts to the existing
// /api/videos pipeline (Cloudinary upload, YouTube, or external URL) and,
// when a module is chosen, attaches the result as a lesson in that module.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Link2, Loader2, Plus, Upload, Video, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface CourseAddContentModule {
  id: string;
  title: string;
}

interface CourseAddContentMenuProps {
  courseId: string;
  programmeId: string | null;
  institutionId?: string | null;
  year?: number | null;
  period?: string | null;
  modules: CourseAddContentModule[];
}

const inputClassName =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const labelClassName = 'mb-1.5 block text-xs font-medium text-slate-500';

type SourceKind = 'upload' | 'youtube' | 'external';

/** Parse "MM:SS", "H:MM:SS", or plain seconds into whole seconds. */
function parseDurationInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const parts = trimmed.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function CourseAddContentMenu({
  courseId,
  programmeId,
  institutionId,
  year,
  period,
  modules,
}: CourseAddContentMenuProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceKind, setSourceKind] = useState<SourceKind>('upload');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationInput, setDurationInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setModuleId('');
    setVideoUrl('');
    setDurationInput('');
    setFile(null);
    setSourceKind('upload');
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!programmeId) {
      setFormError('This course has no programme assigned, so a video cannot be added yet.');
      return;
    }
    if (sourceKind === 'upload' && !file) {
      setFormError('Choose a video file to upload.');
      return;
    }
    if (sourceKind !== 'upload' && !videoUrl.trim()) {
      setFormError('Paste a video URL.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const formData = new FormData();
      formData.set('title', title.trim());
      formData.set('description', description.trim());
      formData.set('source', sourceKind);
      formData.set('courseMode', 'existing');
      formData.set('courseId', courseId);
      formData.set('programmeId', programmeId);
      if (institutionId) formData.set('institutionId', institutionId);
      if (year != null) formData.set('year', String(year));
      if (period) formData.set('period', period);
      const duration = parseDurationInput(durationInput);
      if (duration != null) formData.set('duration', String(duration));
      if (sourceKind === 'upload' && file) formData.set('file', file);
      if (sourceKind === 'youtube') formData.set('youtubeUrl', videoUrl.trim());
      if (sourceKind === 'external') formData.set('externalUrl', videoUrl.trim());

      const res = await fetch('/api/videos', { method: 'POST', body: formData });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Failed to add video');
      }

      // Attach into the chosen module as a lesson (admin API only).
      if (moduleId) {
        const lessonRes = await fetch('/api/lessons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: title.trim(), description: description.trim() || undefined, moduleId, videoId: data.id }),
        });
        if (!lessonRes.ok) {
          const lessonData = (await lessonRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(lessonData.error || 'Video added, but attaching it to the module failed');
        }
      }

      toast.success('Video added to course');
      setModalOpen(false);
      resetForm();
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add video';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const sourceTabs: Array<{ id: SourceKind; label: string }> = [
    { id: 'upload', label: 'Upload file' },
    { id: 'youtube', label: 'YouTube URL' },
    { id: 'external', label: 'External URL' },
  ];

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Content
          <ChevronDown className={cn('h-4 w-4 transition-transform', menuOpen && 'rotate-180')} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
          >
            <Link
              href={`/admin/courses/${courseId}/modules/create`}
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Add Module
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setModalOpen(true);
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Video className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Upload / Add Video
            </button>
            <a
              href="#course-videos"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Link2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              View Course Videos
            </a>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Upload or add a video"
          onClick={() => !submitting && setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Upload / Add Video
                </h3>
                <p className="mt-0.5 text-sm text-slate-500">Add a video to this course.</p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close add video form"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className={labelClassName}>Video source</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="tablist" aria-label="Video source">
                  {sourceTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={sourceKind === tab.id}
                      onClick={() => setSourceKind(tab.id)}
                      className={cn(
                        'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                        sourceKind === tab.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="add-video-title" className={labelClassName}>Title *</label>
                <input
                  id="add-video-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Lecture 1 — Introduction"
                  required
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="add-video-module" className={labelClassName}>Module</label>
                <select
                  id="add-video-module"
                  value={moduleId}
                  onChange={(e) => setModuleId(e.target.value)}
                  className={inputClassName}
                >
                  <option value="">Course only (no module)</option>
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
              </div>

              {sourceKind === 'upload' ? (
                <div>
                  <label htmlFor="add-video-file" className={labelClassName}>Video file *</label>
                  <input
                    id="add-video-file"
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className={inputClassName}
                  />
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                    <Upload className="h-3 w-3" aria-hidden="true" /> MP4, WebM, OGG or MOV, up to 50MB.
                  </p>
                </div>
              ) : (
                <div>
                  <label htmlFor="add-video-url" className={labelClassName}>
                    {sourceKind === 'youtube' ? 'YouTube URL *' : 'External video URL *'}
                  </label>
                  <input
                    id="add-video-url"
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder={sourceKind === 'youtube' ? 'https://www.youtube.com/watch?v=…' : 'https://…'}
                    required
                    className={inputClassName}
                  />
                </div>
              )}

              <div>
                <label htmlFor="add-video-description" className={labelClassName}>Description</label>
                <textarea
                  id="add-video-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="What does this video cover?"
                  className={cn(inputClassName, 'resize-none')}
                />
              </div>

              <div>
                <label htmlFor="add-video-duration" className={labelClassName}>
                  Duration {sourceKind === 'upload' ? '(auto on upload)' : '(optional)'}
                </label>
                <input
                  id="add-video-duration"
                  type="text"
                  inputMode="numeric"
                  value={durationInput}
                  onChange={(e) => setDurationInput(e.target.value)}
                  placeholder="e.g. 12:34"
                  disabled={sourceKind === 'upload'}
                  className={inputClassName}
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="mt-4 text-sm text-red-600">{formError}</p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Adding...
                  </>
                ) : (
                  'Add Video'
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
