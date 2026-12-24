'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Trash2,
  Upload,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { SearchInput } from '@/components/ui/search-input';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getInlineUrl } from '@/lib/cloudinary-url';
import FileViewer from '@/components/FileViewer';
import {
  VideoPlayerModal,
  type CourseVideo,
} from '@/components/course-videos/video-player-modal';
import { detectSlideCount } from '@/lib/lecture-slides/detect-slide-count';

export interface SlideCourseOption {
  id: string;
  code: string;
  title: string;
  department?: string | null;
}

export interface SlideVideoOption {
  id: string;
  title: string;
  url: string;
  youtubeId: string | null;
  thumbnail: string | null;
  duration: number | null;
  source: string | null;
  courseId: string | null;
}

export interface LectureSlideItem {
  id: string;
  title: string;
  description: string | null;
  embedUrl: string | null;
  fileUrl: string | null;
  contentType: string | null;
  slideCount?: number | null;
  thumbnailUrl?: string | null;
  videoId?: string | null;
  videoUrl?: string | null;
  order: number;
  category: string | null;
  courseId: string | null;
  course?: {
    id?: string;
    code: string;
    title: string;
    description?: string | null;
    programme?: { name: string } | null;
  } | null;
  creator?: {
    name: string | null;
  } | null;
  createdAt: string;
}

interface SlideCourseGroup {
  key: string;
  courseId: string | null;
  code: string;
  title: string;
  description: string | null;
  department: string | null;
  slides: LectureSlideItem[];
  modules: string[];
}

interface LectureSlidesBrowserProps {
  title?: string;
  initialSlides?: LectureSlideItem[];
  fetchFromApi?: boolean;
  editable?: boolean;
  courseOptions?: SlideCourseOption[];
  videoOptions?: SlideVideoOption[];
}

function getCourseGroupKey(slide: LectureSlideItem): string {
  if (slide.course?.id) return slide.course.id;
  if (slide.courseId) return slide.courseId;
  const code = (slide.course?.code || '').trim().toUpperCase();
  if (code) return `code-${code}`;
  return 'general';
}

function getFormatBadge(slide: LectureSlideItem): string {
  const ct = (slide.contentType || '').toLowerCase();
  const url = (slide.fileUrl || slide.embedUrl || '').toLowerCase();
  if (ct === 'pptx' || url.includes('.pptx')) return 'PPTX';
  if (ct === 'ppt' || url.includes('.ppt')) return 'PPT';
  if (ct === 'pdf' || url.includes('.pdf')) return 'PDF';
  if (ct === 'google_slides' || slide.embedUrl?.includes('docs.google.com')) return 'SLIDES';
  return 'DECK';
}

function formatSequenceBadge(order: number, index: number): string {
  const num = order > 0 ? order : index + 1;
  return String(num).padStart(2, '0');
}

function buildMetadataLabel(slide: LectureSlideItem, seq: string): string {
  const base = slide.category || `Lecture ${seq}`;
  if (typeof slide.slideCount === 'number' && slide.slideCount > 0) {
    return `${base} · ${slide.slideCount} ${slide.slideCount === 1 ? 'Slide' : 'Slides'}`;
  }
  return base;
}

function resolveCompanionVideo(
  slide: LectureSlideItem,
  videoOptions: SlideVideoOption[]
): CourseVideo | null {
  if (slide.videoId) {
    const matched = videoOptions.find((v) => v.id === slide.videoId);
    if (matched) {
      return {
        id: matched.id,
        title: matched.title,
        description: null,
        url: matched.url,
        youtubeId: matched.youtubeId,
        thumbnail: matched.thumbnail,
        duration: matched.duration,
        source: matched.source,
        order: null,
      };
    }
  }
  if (slide.videoUrl) {
    const isYt =
      slide.videoUrl.includes('youtube.com') || slide.videoUrl.includes('youtu.be');
    return {
      id: `slide-video-${slide.id}`,
      title: `${slide.title} — Lecture Video`,
      description: slide.description,
      url: slide.videoUrl,
      youtubeId: null,
      thumbnail: slide.thumbnailUrl ?? null,
      duration: null,
      source: isYt ? 'youtube' : null,
      order: null,
    };
  }
  return null;
}

function SlideThumbnail({
  slide,
  sequenceLabel,
}: {
  slide: LectureSlideItem;
  sequenceLabel: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(slide.thumbnailUrl) && !imgFailed;

  return (
    <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 sm:w-44">
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- external uploaded cover image URL
        <img
          src={slide.thumbnailUrl as string}
          alt={slide.title}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center text-slate-400"
          aria-hidden="true"
        >
          <Presentation className="h-8 w-8" />
        </div>
      )}

      <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-slate-700/90 px-2 py-0.5 text-xs font-semibold text-white tabular-nums backdrop-blur-xs">
        {sequenceLabel}
      </span>
    </div>
  );
}

function SlideFormModal({
  mode,
  slide,
  defaultCourseId,
  nextOrder,
  courseOptions,
  videoOptions,
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  slide?: LectureSlideItem;
  defaultCourseId?: string | null;
  nextOrder: number;
  courseOptions: SlideCourseOption[];
  videoOptions: SlideVideoOption[];
  onClose: () => void;
  onSaved: (savedSlide: LectureSlideItem) => void;
}) {
  const [courseId, setCourseId] = useState(
    slide?.courseId || slide?.course?.id || defaultCourseId || courseOptions[0]?.id || ''
  );
  const [title, setTitle] = useState(slide?.title ?? '');
  const [category, setCategory] = useState(slide?.category ?? '');
  const [order, setOrder] = useState(String(slide?.order ?? nextOrder));
  const [description, setDescription] = useState(slide?.description ?? '');
  const [embedUrl, setEmbedUrl] = useState(slide?.embedUrl ?? '');
  const [fileUrl, setFileUrl] = useState(slide?.fileUrl ?? '');
  const [contentType, setContentType] = useState(slide?.contentType ?? 'pdf');
  const [fileName, setFileName] = useState('');

  // Auto-detected slide count
  const [slideCount, setSlideCount] = useState<string>(
    slide?.slideCount ? String(slide.slideCount) : ''
  );
  const [detectionStatus, setDetectionStatus] = useState<
    'idle' | 'detecting' | 'detected' | 'failed'
  >(slide?.slideCount ? 'detected' : 'idle');

  // Optional cover image
  const [thumbnailUrl, setThumbnailUrl] = useState(slide?.thumbnailUrl ?? '');
  const [uploadingCover, setUploadingCover] = useState(false);

  // Optional companion video
  const [videoId, setVideoId] = useState(slide?.videoId ?? '');
  const [videoUrl, setVideoUrl] = useState(slide?.videoUrl ?? '');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const courseVideoOptions = useMemo(
    () =>
      courseId
        ? videoOptions.filter((v) => !v.courseId || v.courseId === courseId)
        : videoOptions,
    [courseId, videoOptions]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading && !uploadingCover) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [saving, uploading, uploadingCover, onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    setFileName(file.name);
    setDetectionStatus('detecting');

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pptx')) setContentType('pptx');
    else if (lower.endsWith('.ppt')) setContentType('ppt');
    else if (lower.endsWith('.pdf') || file.type === 'application/pdf') setContentType('pdf');

    // Run slide/page count detection immediately on the selected file
    const countPromise = detectSlideCount(file);

    try {
      const fd = new FormData();
      fd.append('file', file);
      const [detectedCount, res] = await Promise.all([
        countPromise,
        fetch('/api/upload', { method: 'POST', body: fd }),
      ]);

      if (detectedCount !== null && detectedCount > 0) {
        setSlideCount(String(detectedCount));
        setDetectionStatus('detected');
      } else {
        setDetectionStatus('failed');
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(data.error || 'Upload failed');
      }
      const data = await res.json();
      setFileUrl(data.url);
      toast.success(
        detectedCount ? `Slide deck uploaded (${detectedCount} slides detected)` : 'Slide deck uploaded'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setError(msg);
      setFileName('');
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a PNG, JPG, or WEBP image');
      return;
    }
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Cover upload failed' }));
        throw new Error(data.error || 'Cover upload failed');
      }
      const data = await res.json();
      setThumbnailUrl(data.url);
      toast.success('Cover image uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cover upload failed');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Title is required');
      return;
    }
    if (!courseId) {
      setError('Please select a course');
      return;
    }
    if (!fileUrl && !embedUrl.trim()) {
      setError('Please upload a slide file or provide a Google Slides embed URL');
      return;
    }

    setSaving(true);
    try {
      const selectedCourse = courseOptions.find((c) => c.id === courseId);
      const url = mode === 'create' ? '/api/lecture-slides' : `/api/lecture-slides/${slide!.id}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const parsedCount = slideCount.trim() ? parseInt(slideCount.trim(), 10) : null;
      const linkedVideo = videoId ? videoOptions.find((v) => v.id === videoId) : null;

      const payload = {
        title: trimmedTitle,
        description: description.trim() || null,
        category: category.trim() || null,
        order: Number.isFinite(parseInt(order, 10)) ? parseInt(order, 10) : 0,
        courseId,
        fileUrl: fileUrl || null,
        embedUrl: embedUrl.trim() || null,
        contentType: fileUrl ? contentType || 'pdf' : 'google_slides',
        slideCount: parsedCount && Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : null,
        thumbnailUrl: thumbnailUrl.trim() || null,
        videoId: videoId || null,
        videoUrl: videoUrl.trim() || linkedVideo?.url || null,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to save lecture slides' }));
        throw new Error(data.error || 'Failed to save lecture slides');
      }

      const saved = await res.json();
      const normalized: LectureSlideItem = {
        id: saved.id,
        title: saved.title,
        description: saved.description ?? null,
        embedUrl: saved.embedUrl ?? null,
        fileUrl: saved.fileUrl ?? null,
        contentType: saved.contentType ?? null,
        slideCount: saved.slideCount ?? payload.slideCount,
        thumbnailUrl: saved.thumbnailUrl ?? payload.thumbnailUrl,
        videoId: saved.videoId ?? payload.videoId,
        videoUrl: saved.videoUrl ?? payload.videoUrl,
        order: typeof saved.order === 'number' ? saved.order : parseInt(order, 10) || 0,
        category: saved.category ?? null,
        courseId: saved.courseId ?? courseId,
        course:
          saved.course ??
          (selectedCourse
            ? {
                id: selectedCourse.id,
                code: selectedCourse.code,
                title: selectedCourse.title,
                programme: selectedCourse.department ? { name: selectedCourse.department } : null,
              }
            : slide?.course ?? null),
        creator: slide?.creator ?? null,
        createdAt: saved.createdAt ?? new Date().toISOString(),
      };

      toast.success(mode === 'create' ? 'Lecture slides uploaded' : 'Lecture slides updated');
      onSaved(normalized);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save lecture slides';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Upload Slides' : `Edit ${slide?.title}`}
      onClick={() => !saving && !uploading && !uploadingCover && onClose()}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Upload Slides' : 'Edit Lecture Slides'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Slide count is auto-detected from PDF and PPTX files.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading || uploadingCover}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="ls-course" className="mb-1 block text-xs font-medium text-slate-700">
              Course *
            </label>
            <select
              id="ls-course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              <option value="">Select a course…</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ls-title" className="mb-1 block text-xs font-medium text-slate-700">
              Lecture Title *
            </label>
            <Input
              id="ls-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. Introduction to Algorithms"
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ls-module" className="mb-1 block text-xs font-medium text-slate-700">
                Module / Week
              </label>
              <Input
                id="ls-module"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Week 1"
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="ls-order" className="mb-1 block text-xs font-medium text-slate-700">
                Display Order
              </label>
              <Input
                id="ls-order"
                type="number"
                min={0}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ls-desc" className="mb-1 block text-xs font-medium text-slate-700">
              Summary
            </label>
            <Textarea
              id="ls-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief 1–2 line summary of the lecture deck…"
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          {/* Slide Deck File Upload + Auto Detection Readout */}
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700">
              {mode === 'create' ? 'Upload Slide Deck (PDF, PPTX)' : 'Replace Slide Deck (optional)'}
            </span>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-4 text-sm text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/40">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
              <span>
                {uploading
                  ? 'Uploading & counting slides…'
                  : fileName
                    ? fileName
                    : fileUrl
                      ? 'Current deck attached — click to replace'
                      : 'Click to upload PDF or PPTX'}
              </span>
              <input
                type="file"
                accept=".pdf,.ppt,.pptx"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {detectionStatus === 'detected' && slideCount && (
              <p className="mt-1.5 text-xs font-medium text-slate-600">
                Detected: <span className="font-semibold text-slate-900">{slideCount} slides</span>
              </p>
            )}
            {detectionStatus === 'failed' && (
              <div className="mt-2 flex items-center gap-2">
                <label htmlFor="ls-count-fallback" className="text-xs text-slate-500 whitespace-nowrap">
                  Couldn&apos;t auto-detect. Slide count:
                </label>
                <Input
                  id="ls-count-fallback"
                  type="number"
                  min={1}
                  value={slideCount}
                  onChange={(e) => setSlideCount(e.target.value)}
                  placeholder="Optional"
                  className="h-8 w-24 rounded-lg border-slate-200 bg-white text-xs text-slate-900"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="ls-embed" className="mb-1 block text-xs font-medium text-slate-700">
              Or Google Slides Embed URL (optional)
            </label>
            <Input
              id="ls-embed"
              type="url"
              value={embedUrl}
              onChange={(e) => setEmbedUrl(e.target.value)}
              placeholder="https://docs.google.com/presentation/..."
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          {/* Optional Cover Image */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">Cover Image (Optional)</span>
              {thumbnailUrl && (
                <button
                  type="button"
                  onClick={() => setThumbnailUrl('')}
                  className="text-xs font-medium text-slate-500 transition hover:text-red-600"
                >
                  Remove image
                </button>
              )}
            </div>
            <div className="mt-2 flex items-center gap-3">
              {thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbnailUrl}
                  alt="Cover preview"
                  className="h-14 w-24 shrink-0 rounded-lg border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                  <Presentation className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50">
                {uploadingCover ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                )}
                {uploadingCover ? 'Uploading…' : thumbnailUrl ? 'Swap image' : 'Choose PNG/JPG/WEBP'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCoverChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Optional Companion Lecture Video */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">
                Companion Lecture Video (Optional)
              </span>
              {(videoId || videoUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    setVideoId('');
                    setVideoUrl('');
                  }}
                  className="text-xs font-medium text-slate-500 transition hover:text-red-600"
                >
                  Clear video
                </button>
              )}
            </div>

            {courseVideoOptions.length > 0 && (
              <select
                aria-label="Link existing course video"
                value={videoId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setVideoId(nextId);
                  if (nextId) {
                    const matched = videoOptions.find((v) => v.id === nextId);
                    if (matched) setVideoUrl(matched.url);
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              >
                <option value="">Select an existing course video…</option>
                {courseVideoOptions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            )}

            <Input
              aria-label="Or paste companion video URL"
              type="url"
              value={videoUrl}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                if (!e.target.value) setVideoId('');
              }}
              placeholder="Or paste a YouTube / video URL..."
              className="h-9 rounded-lg border-slate-200 bg-white text-xs text-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || uploading || uploadingCover}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading || uploadingCover || (!fileUrl && !embedUrl.trim())}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving…' : mode === 'create' ? 'Upload Slides' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteSlideModal({
  slide,
  onClose,
  onDeleted,
}: {
  slide: LectureSlideItem;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/lecture-slides/${slide.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to delete lecture slides' }));
        throw new Error(data.error || 'Failed to delete lecture slides');
      }
      toast.success('Lecture slides deleted');
      onDeleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete lecture slides';
      toast.error(msg);
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Delete ${slide.title}`}
      onClick={() => !deleting && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-slate-900">Delete lecture slides?</h3>
        <p className="mt-1.5 text-sm text-slate-500">
          This will permanently remove{' '}
          <span className="font-medium text-slate-900">&ldquo;{slide.title}&rdquo;</span>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LectureSlidesBrowser({
  title = 'Lecture Slides',
  initialSlides,
  fetchFromApi = !initialSlides,
  editable = false,
  courseOptions = [],
  videoOptions = [],
}: LectureSlidesBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const universityFilter = searchParams.get('university') || '';
  const activeCourseKey = searchParams.get('course') || null;
  const activeModule = searchParams.get('module') || 'all';

  const [slides, setSlides] = useState<LectureSlideItem[]>(initialSlides ?? []);
  const [loading, setLoading] = useState(fetchFromApi);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [courseSearch, setCourseSearch] = useState('');
  const [slideSearch, setSlideSearch] = useState('');

  // Viewer, video player & CRUD modal states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewType, setPreviewType] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<CourseVideo | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<LectureSlideItem | null>(null);
  const [deletingSlide, setDeletingSlide] = useState<LectureSlideItem | null>(null);

  useEffect(() => {
    if (!fetchFromApi) return;

    let cancelled = false;
    const params = new URLSearchParams();
    if (universityFilter) params.set('university', universityFilter);

    async function load() {
      try {
        const res = await fetch(
          `/api/lecture-slides${params.toString() ? `?${params.toString()}` : ''}`
        );
        if (!res.ok) throw new Error('Failed to load lecture slides');
        const data = await res.json();
        if (!cancelled) {
          setSlides(Array.isArray(data) ? data : []);
          setError(false);
        }
      } catch {
        if (!cancelled) {
          setSlides([]);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [fetchFromApi, universityFilter, reloadTick]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(false);
    setReloadTick((t) => t + 1);
  }, []);

  const navigate = useCallback(
    (courseKey: string | null, moduleName: string | null = null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (courseKey) next.set('course', courseKey);
      else next.delete('course');

      if (moduleName && moduleName !== 'all') next.set('module', moduleName);
      else next.delete('module');

      setSlideSearch('');
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const courseGroups = useMemo<SlideCourseGroup[]>(() => {
    const map = new Map<string, SlideCourseGroup>();
    for (const slide of slides) {
      const key = getCourseGroupKey(slide);
      const code = (slide.course?.code || 'General').trim();
      const courseTitle =
        slide.course?.title || (code === 'General' ? 'General Slides' : code);
      const department = slide.course?.programme?.name ?? null;
      const description = slide.course?.description ?? null;

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          courseId: slide.course?.id ?? slide.courseId ?? null,
          code,
          title: courseTitle,
          description,
          department,
          slides: [],
          modules: [],
        };
        map.set(key, group);
      }
      group.slides.push(slide);
    }

    for (const group of map.values()) {
      group.slides.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
      group.modules = [
        ...new Set(group.slides.map((s) => (s.category || '').trim()).filter(Boolean)),
      ];
    }

    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [slides]);

  const filteredCourseGroups = useMemo(() => {
    if (!courseSearch.trim()) return courseGroups;
    const q = courseSearch.trim().toLowerCase();
    return courseGroups.filter(
      (g) =>
        g.code.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        (g.department?.toLowerCase() || '').includes(q)
    );
  }, [courseGroups, courseSearch]);

  const activeCourse = useMemo(() => {
    if (!activeCourseKey) return null;
    return courseGroups.find((g) => g.key === activeCourseKey) ?? null;
  }, [courseGroups, activeCourseKey]);

  const courseSlides = useMemo(() => activeCourse?.slides ?? [], [activeCourse]);

  const moduleCounts = useMemo(() => {
    const counts: Record<string, number> = { all: courseSlides.length };
    for (const s of courseSlides) {
      const m = (s.category || '').trim();
      if (m) counts[m] = (counts[m] ?? 0) + 1;
    }
    return counts;
  }, [courseSlides]);

  const filteredSlides = useMemo(() => {
    let result = courseSlides;
    if (activeModule !== 'all') {
      result = result.filter((s) => (s.category || '').trim() === activeModule);
    }
    if (slideSearch.trim()) {
      const q = slideSearch.trim().toLowerCase();
      result = result.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          (s.description?.toLowerCase() || '').includes(q) ||
          (s.category?.toLowerCase() || '').includes(q)
      );
    }
    return result;
  }, [courseSlides, activeModule, slideSearch]);

  const handleViewSlides = (slide: LectureSlideItem) => {
    if (slide.embedUrl) {
      window.open(slide.embedUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!slide.fileUrl) return;
    const badge = getFormatBadge(slide);
    if (badge === 'PPTX' || badge === 'PPT') {
      window.open(
        `https://docs.google.com/viewer?url=${encodeURIComponent(slide.fileUrl)}&embedded=true`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }
    setPreviewUrl(getInlineUrl(slide.fileUrl));
    setPreviewTitle(slide.title);
    setPreviewType(slide.contentType || 'pdf');
  };

  const closePreview = () => {
    setPreviewUrl(null);
    setPreviewTitle('');
    setPreviewType(null);
  };

  const handleCreated = (created: LectureSlideItem) => {
    setCreateOpen(false);
    setSlides((prev) => [...prev, created]);
    router.refresh();
  };

  const handleUpdated = (updated: LectureSlideItem) => {
    setEditingSlide(null);
    setSlides((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    router.refresh();
  };

  const handleDeleted = () => {
    if (!deletingSlide) return;
    const deletedId = deletingSlide.id;
    setDeletingSlide(null);
    setSlides((prev) => prev.filter((s) => s.id !== deletedId));
    router.refresh();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-page space-y-6">
        <div className="h-10 w-64 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-page">
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-600" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Failed to load lecture slides</h3>
          <p className="mt-1 mb-4 text-sm text-slate-500">
            Something went wrong while fetching lecture slides. Please try again.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-page space-y-6 bg-[#F8FAFC]">
      {/* LEVEL 1: LECTURE SLIDES COURSE DIRECTORY */}
      {!activeCourseKey ? (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-1 sm:justify-end">
              <div className="w-full sm:max-w-sm">
                <SearchInput
                  placeholder="Search by course name, code, or department..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  aria-label="Search courses"
                  className="rounded-xl border-slate-200 bg-white text-slate-900"
                />
              </div>

              {editable && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload Slides
                </button>
              )}
            </div>
          </div>

          {filteredCourseGroups.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center shadow-xs">
              <Presentation className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                {courseGroups.length === 0 ? 'No lecture slides yet' : 'No courses match your search'}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {courseGroups.length === 0
                  ? editable
                    ? 'Upload your first slide deck to create a course folder.'
                    : 'Lecture slides will appear here once uploaded.'
                  : 'Try searching with a different course name, code, or department.'}
              </p>
              {editable && courseGroups.length === 0 && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload Slides
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourseGroups.map((group) => (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => navigate(group.key, 'all')}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition cursor-pointer hover:border-blue-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {group.code}
                      </span>
                      {group.department && (
                        <span className="inline-flex max-w-full truncate items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {group.department}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {group.title}
                    </h2>
                    {group.description && (
                      <p className="mt-1 line-clamp-1 text-sm text-slate-500">
                        {group.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
                    <div className="flex items-center gap-3">
                      <span>
                        {group.slides.length}{' '}
                        {group.slides.length === 1 ? 'Slide Deck' : 'Slide Decks'}
                      </span>
                      {group.modules.length > 0 && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span>
                            {group.modules.length}{' '}
                            {group.modules.length === 1 ? 'Module' : 'Modules'}
                          </span>
                        </>
                      )}
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : !activeCourse ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Course not found</h3>
          <p className="mt-1 mb-4 text-sm text-slate-500">
            This course does not have any lecture slides available right now.
          </p>
          <button
            type="button"
            onClick={() => navigate(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to Lecture Slides
          </button>
        </div>
      ) : (
        /* LEVEL 2: DISTINCT HORIZONTAL SLIDE-DECK VIEW */
        <>
          <div className="space-y-4">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm">
              <button
                type="button"
                onClick={() => navigate(null)}
                className="font-medium text-slate-500 transition hover:text-blue-600"
              >
                Lecture Slides
              </button>
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span className="font-medium text-slate-900">
                {activeCourse.code} — {activeCourse.title}
              </span>
            </nav>

            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {activeCourse.code}
                  </span>
                  {activeCourse.department && (
                    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {activeCourse.department}
                    </span>
                  )}
                  <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                    {courseSlides.length}{' '}
                    {courseSlides.length === 1 ? 'Slide Deck' : 'Slide Decks'}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">{activeCourse.title}</h1>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="w-full sm:w-72">
                  <SearchInput
                    placeholder="Search lecture slides by topic or week..."
                    value={slideSearch}
                    onChange={(e) => setSlideSearch(e.target.value)}
                    aria-label="Search lecture slides"
                    className="rounded-xl border-slate-200 bg-white text-slate-900"
                  />
                </div>

                {editable && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Upload Slides
                  </button>
                )}
              </div>
            </div>

            {/* Module / Unit Filter Bar */}
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar"
              role="tablist"
              aria-label="Lecture modules"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeModule === 'all'}
                onClick={() => navigate(activeCourse.key, 'all')}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  activeModule === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>All Lectures</span>
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums ${
                    activeModule === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {moduleCounts.all ?? 0}
                </span>
              </button>

              {activeCourse.modules.map((mod) => {
                const isActive = activeModule === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => navigate(activeCourse.key, mod)}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{mod}</span>
                    <span
                      className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {moduleCounts[mod] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wide Horizontal Slide-Deck Cards */}
          {filteredSlides.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
              <Presentation className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">No lecture slides found</h3>
              <p className="mt-1 text-sm text-slate-500">
                {slideSearch
                  ? 'Try clearing your search query.'
                  : editable
                    ? 'Upload a slide deck to populate this course.'
                    : 'No slide decks are available in this module yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredSlides.map((slide, idx) => {
                const seq = formatSequenceBadge(slide.order, idx);
                const formatBadge = getFormatBadge(slide);
                const metadataLabel = buildMetadataLabel(slide, seq);
                const companionVideo = resolveCompanionVideo(slide, videoOptions);
                const downloadHref = slide.fileUrl || slide.embedUrl || '#';

                return (
                  <article
                    key={slide.id}
                    className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row"
                  >
                    {/* Left 16:9 slide preview with dark slate sequence badge */}
                    <SlideThumbnail slide={slide} sequenceLabel={seq} />

                    {/* Right deck metadata & actions */}
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                              {metadataLabel}
                            </span>
                            {companionVideo && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                <VideoIcon className="h-3 w-3" aria-hidden="true" />
                                Video
                              </span>
                            )}
                            <span className="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-500 uppercase">
                              {formatBadge}
                            </span>
                          </div>

                          {editable && (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => setEditingSlide(slide)}
                                title="Edit"
                                aria-label={`Edit ${slide.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingSlide(slide)}
                                title="Delete"
                                aria-label={`Delete ${slide.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>

                        <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-slate-900">
                          {slide.title}
                        </h3>
                        {slide.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-500 leading-relaxed">
                            {slide.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {companionVideo && (
                          <button
                            type="button"
                            onClick={() => setActiveVideo(companionVideo)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                          >
                            <VideoIcon className="h-4 w-4" aria-hidden="true" />
                            Watch Video
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleViewSlides(slide)}
                          disabled={!slide.fileUrl && !slide.embedUrl}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          View Slides
                        </button>
                        {slide.fileUrl ? (
                          <a
                            href={downloadHref}
                            download
                            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            Download
                          </a>
                        ) : (
                          <a
                            href={downloadHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            Open Link
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Inline PDF Viewer */}
      <FileViewer
        isOpen={!!previewUrl}
        onClose={closePreview}
        fileUrl={previewUrl || ''}
        title={previewTitle}
        fileType={previewType}
        downloadUrl={
          previewUrl ? previewUrl.replace('fl_attachment:false/', '') : undefined
        }
      />

      {/* Companion Video Player Modal */}
      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />

      {/* Admin Upload Modal */}
      {createOpen && (
        <SlideFormModal
          mode="create"
          defaultCourseId={activeCourse?.courseId ?? null}
          nextOrder={courseSlides.length + 1}
          courseOptions={courseOptions}
          videoOptions={videoOptions}
          onClose={() => setCreateOpen(false)}
          onSaved={handleCreated}
        />
      )}

      {/* Admin Edit Modal */}
      {editingSlide && (
        <SlideFormModal
          mode="edit"
          slide={editingSlide}
          nextOrder={editingSlide.order}
          courseOptions={courseOptions}
          videoOptions={videoOptions}
          onClose={() => setEditingSlide(null)}
          onSaved={handleUpdated}
        />
      )}

      {/* Admin Delete Confirmation Modal */}
      {deletingSlide && (
        <DeleteSlideModal
          slide={deletingSlide}
          onClose={() => setDeletingSlide(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
