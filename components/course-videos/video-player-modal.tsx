'use client';

// Shared course-video presentation: player modal (YouTube/Vimeo iframe or
// native <video>), duration formatting, and the videos grid used on both the
// admin course workspace and the student course page.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Maximize2, Pencil, Play, PlayCircle, Trash2, Video as VideoIcon, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { appendOriginParam } from '@/lib/youtube-embed';

export interface CourseVideo {
  id: string;
  title: string;
  description: string | null;
  url: string;
  youtubeId: string | null;
  thumbnail: string | null;
  duration: number | null;
  source: string | null;
  order: number | null;
}

export function formatDuration(totalSeconds: number | null | undefined): string | null {
  if (totalSeconds == null || !Number.isFinite(totalSeconds) || totalSeconds <= 0) return null;
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]+)/,
    /(?:youtu\.be\/)([\w-]+)/,
    /(?:youtube\.com\/embed\/)([\w-]+)/,
    /(?:youtube\.com\/shorts\/)([\w-]+)/,
    /(?:youtube\.com\/live\/)([\w-]+)/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function vimeoIdFromUrl(url: string): string | null {
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match?.[1] ?? null;
}

function getResolvedYouTubeId(video: CourseVideo): string | null {
  return video.youtubeId || extractYouTubeId(video.url);
}

function getExternalVideoLink(video: CourseVideo, youtubeId: string | null, vimeoId: string | null): string {
  if (youtubeId) return `https://www.youtube.com/watch?v=${youtubeId}`;
  if (vimeoId) return `https://vimeo.com/${vimeoId}`;
  return video.url;
}

export function VideoPlayerModal({
  video,
  onClose,
}: {
  video: CourseVideo | null;
  onClose: () => void;
}) {
  const [playbackErrorId, setPlaybackErrorId] = useState<string | null>(null);

  useEffect(() => {
    if (!video) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [video, onClose]);

  if (!video) return null;

  const youtubeId = getResolvedYouTubeId(video);
  const vimeoId = !youtubeId ? vimeoIdFromUrl(video.url) : null;
  const duration = formatDuration(video.duration);
  const hasPlaybackError = playbackErrorId === video.id;
  const externalLink = getExternalVideoLink(video, youtubeId, vimeoId);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-narrow overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border p-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-foreground">
              {video.title}
            </h3>
            {duration && <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{duration}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="aspect-video w-full bg-slate-950">
          {youtubeId ? (
            <iframe
              className="h-full w-full"
              src={appendOriginParam(`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1`)}
              title={video.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : vimeoId ? (
            <iframe
              className="h-full w-full"
              src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1&playsinline=1`}
              title={video.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; fullscreen; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : hasPlaybackError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
              <VideoIcon className="h-10 w-10 text-slate-400" aria-hidden="true" />
              <p className="text-sm font-medium">This video could not be loaded here.</p>
              <a
                href={externalLink}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                Open video directly
              </a>
            </div>
          ) : (
            <video
              key={video.url}
              className="h-full w-full"
              src={video.url}
              poster={video.thumbnail ?? undefined}
              controls
              playsInline
              preload="metadata"
              onError={() => setPlaybackErrorId(video.id)}
            >
              Your browser does not support the video tag.
            </video>
          )}
        </div>

        <div className="flex items-start justify-between gap-4 p-4">
          {video.description ? (
            <p className="text-sm whitespace-pre-wrap text-pretty text-muted-foreground">
              {video.description}
            </p>
          ) : (
            <span />
          )}
          {externalLink && (
            <a
              href={externalLink}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-xs font-medium text-primary hover:underline"
            >
              {youtubeId ? 'Watch on YouTube' : 'Open video'}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export interface CourseVideoGridItem extends CourseVideo {
  moduleTitle?: string | null;
  /** When set (student lesson videos), clicking goes to the lesson view. */
  lessonId?: string | null;
}

function CourseVideoCard({
  video,
  isPlaying,
  onPlay,
  onExpand,
  onEdit,
  onDelete,
}: {
  video: CourseVideoGridItem;
  isPlaying: boolean;
  onPlay: () => void;
  onExpand: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [previewVideoFailed, setPreviewVideoFailed] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);

  const youtubeId = getResolvedYouTubeId(video);
  const vimeoId = !youtubeId ? vimeoIdFromUrl(video.url) : null;
  const isYouTube = Boolean(youtubeId) || video.source === 'youtube';
  const duration = formatDuration(video.duration);
  const externalLink = getExternalVideoLink(video, youtubeId, vimeoId);

  const candidateThumbs = [
    video.thumbnail,
    youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : null,
    youtubeId ? `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg` : null,
  ].filter((url): url is string => Boolean(url) && !failedUrls.includes(url as string));

  const thumbUrl = candidateThumbs[0] ?? null;

  const markThumbFailed = (url: string) => {
    setFailedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  return (
    <article className="group flex h-[320px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Top video / thumbnail area — 60% height */}
      <div className="relative h-[60%] w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-900">
        {isPlaying ? (
          youtubeId ? (
            <iframe
              className="h-full w-full bg-black"
              src={appendOriginParam(`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1`)}
              title={video.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : vimeoId ? (
            <iframe
              className="h-full w-full bg-black"
              src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1&playsinline=1`}
              title={video.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; fullscreen; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : playbackFailed ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-950 p-4 text-center text-white">
              <VideoIcon className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="text-xs font-medium">Unable to play video here</p>
              <a
                href={externalLink}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                Open video
              </a>
            </div>
          ) : (
            <video
              key={video.url}
              className="h-full w-full bg-black"
              src={video.url}
              poster={thumbUrl ?? undefined}
              controls
              playsInline
              preload="metadata"
              onError={() => setPlaybackFailed(true)}
            >
              Your browser does not support the video tag.
            </video>
          )
        ) : (
          <button
            type="button"
            onClick={() => {
              setPlaybackFailed(false);
              onPlay();
            }}
            aria-label={`Play ${video.title}`}
            className="relative block h-full w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          >
            {thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- external thumbnails (YouTube/Cloudinary)
              <img
                src={thumbUrl}
                alt={video.title}
                loading="lazy"
                onError={() => markThumbFailed(thumbUrl)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : !isYouTube && !vimeoId && video.url && !previewVideoFailed ? (
              <video
                src={`${video.url}#t=0.5`}
                preload="metadata"
                muted
                playsInline
                onError={() => setPreviewVideoFailed(true)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-50 via-slate-100 to-slate-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950">
                <VideoIcon className="h-10 w-10 text-slate-400 dark:text-slate-600" aria-hidden="true" />
              </div>
            )}

            {/* Subtle scrim so controls and duration always read cleanly */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent opacity-80 transition-opacity group-hover:opacity-95"
            />

            {/* Center YouTube-style play button */}
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span
                className={cn(
                  'flex items-center justify-center text-white shadow-lg transition-all duration-200 group-hover:scale-110',
                  isYouTube
                    ? 'h-10 w-14 rounded-xl bg-[#FF0000]/95 group-hover:bg-[#FF0000]'
                    : 'size-12 rounded-full bg-primary/95 group-hover:bg-primary',
                )}
              >
                <Play className="h-5 w-5 fill-current pl-0.5" aria-hidden="true" />
              </span>
            </span>

            {duration && (
              <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-md bg-black/80 px-1.5 py-0.5 text-caption font-semibold text-white tabular-nums">
                {duration}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Bottom text / metadata area — 40% height */}
      <div className="flex h-[40%] flex-col justify-between p-3.5">
        <div className="min-h-0">
          <div className="flex items-start justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlaybackFailed(false);
                onPlay();
              }}
              className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
            >
              <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                {video.title}
              </h3>
            </button>
            <div className="flex shrink-0 items-center gap-0.5">
              {onEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label={`Edit ${video.title}`}
                  title="Edit video"
                  className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  aria-label={`Delete ${video.title}`}
                  title="Delete video"
                  className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              {!video.lessonId && (
                <button
                  type="button"
                  onClick={onExpand}
                  aria-label={`Open ${video.title} in theater player`}
                  title="Open in player"
                  className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {video.description && (
            <p className="mt-1 line-clamp-1 text-[11px] leading-snug text-muted-foreground">
              {video.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {isYouTube ? (
              <span className="inline-flex shrink-0 items-center rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300">
                YouTube
              </span>
            ) : vimeoId ? (
              <span className="inline-flex shrink-0 items-center rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                Vimeo
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                Video
              </span>
            )}
            {video.moduleTitle && (
              <span className="truncate text-[11px] text-muted-foreground">{video.moduleTitle}</span>
            )}
          </div>
          {isPlaying && (
            <a
              href={externalLink}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[11px] font-medium text-primary hover:underline"
            >
              Open ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

function EditVideoModal({
  video,
  onClose,
  onSaved,
}: {
  video: CourseVideoGridItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description ?? '');
  const [thumbnail, setThumbnail] = useState(video.thumbnail ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [saving, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Title is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          description: description.trim() || null,
          thumbnail: thumbnail.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to update video' }));
        throw new Error(data.error || 'Failed to update video');
      }
      toast.success('Video updated');
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update video';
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
      aria-label={`Edit ${video.title}`}
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground">Edit Video</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close edit dialog"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <div>
            <label htmlFor={`video-title-${video.id}`} className="mb-1 block text-xs font-medium text-foreground">
              Title *
            </label>
            <Input
              id={`video-title-${video.id}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={160}
              placeholder="Video title"
            />
          </div>
          <div>
            <label htmlFor={`video-desc-${video.id}`} className="mb-1 block text-xs font-medium text-foreground">
              Description
            </label>
            <Textarea
              id={`video-desc-${video.id}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Optional description..."
            />
          </div>
          <div>
            <label htmlFor={`video-thumb-${video.id}`} className="mb-1 block text-xs font-medium text-foreground">
              Thumbnail URL (optional)
            </label>
            <Input
              id={`video-thumb-${video.id}`}
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteVideoModal({
  video,
  onClose,
  onDeleted,
}: {
  video: CourseVideoGridItem;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to delete video' }));
        throw new Error(data.error || 'Failed to delete video');
      }
      toast.success('Video deleted');
      onDeleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete video';
      toast.error(msg);
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Delete ${video.title}`}
      onClick={() => !deleting && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-foreground">Delete video?</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          This will permanently remove <span className="font-medium text-foreground">&ldquo;{video.title}&rdquo;</span> from this course.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CourseVideosGrid({
  videos,
  emptyMessage = 'No videos yet.',
  editable = false,
}: {
  videos: CourseVideoGridItem[];
  emptyMessage?: string;
  editable?: boolean;
}) {
  const router = useRouter();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<CourseVideo | null>(null);
  const [editingVideo, setEditingVideo] = useState<CourseVideoGridItem | null>(null);
  const [deletingVideo, setDeletingVideo] = useState<CourseVideoGridItem | null>(null);

  if (videos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
        <PlayCircle className="mx-auto h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
        <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  const handlePlay = (video: CourseVideoGridItem) => {
    if (video.lessonId) {
      router.push(`/student/lessons/${video.lessonId}`);
    } else {
      setPlayingId(video.id);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {videos.map((video) => (
          <CourseVideoCard
            key={video.id + (video.lessonId ?? '')}
            video={video}
            isPlaying={playingId === video.id}
            onPlay={() => handlePlay(video)}
            onExpand={() => {
              setPlayingId(null);
              setActiveVideo(video);
            }}
            onEdit={editable && !video.lessonId ? () => setEditingVideo(video) : undefined}
            onDelete={editable && !video.lessonId ? () => setDeletingVideo(video) : undefined}
          />
        ))}
      </div>

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />

      {editingVideo && (
        <EditVideoModal
          key={editingVideo.id}
          video={editingVideo}
          onClose={() => setEditingVideo(null)}
          onSaved={() => {
            setEditingVideo(null);
            router.refresh();
          }}
        />
      )}

      {deletingVideo && (
        <DeleteVideoModal
          video={deletingVideo}
          onClose={() => setDeletingVideo(null)}
          onDeleted={() => {
            if (playingId === deletingVideo.id) setPlayingId(null);
            setDeletingVideo(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
