'use client';

// Shared course-video presentation: player modal (YouTube/Vimeo iframe or
// native <video>), duration formatting, and the videos grid used on both the
// admin course workspace and the student course page.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlayCircle, X } from 'lucide-react';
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

function vimeoIdFromUrl(url: string): string | null {
  const match = url.match(/vimeo\.com\/(\d+)/);
  return match?.[1] ?? null;
}

export function VideoPlayerModal({
  video,
  onClose,
}: {
  video: CourseVideo | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!video) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [video, onClose]);

  if (!video) return null;

  const vimeoId = !video.youtubeId ? vimeoIdFromUrl(video.url) : null;
  const duration = formatDuration(video.duration);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-narrow overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4 dark:border-slate-800">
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
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="aspect-video w-full bg-slate-950">
          {video.youtubeId ? (
            <iframe
              className="h-full w-full"
              src={appendOriginParam(`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1`)}
              title={video.title}
              allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : vimeoId ? (
            <iframe
              className="h-full w-full"
              src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
              title={video.title}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              className="h-full w-full"
              src={video.url}
              poster={video.thumbnail ?? undefined}
              controls
              autoPlay
              preload="metadata"
            />
          )}
        </div>

        {video.description && (
          <p className="p-4 text-sm whitespace-pre-wrap text-pretty text-muted-foreground dark:text-slate-300">
            {video.description}
          </p>
        )}
      </div>
    </div>
  );
}

export interface CourseVideoGridItem extends CourseVideo {
  moduleTitle?: string | null;
  /** When set (student lesson videos), clicking goes to the lesson view. */
  lessonId?: string | null;
}

export function CourseVideosGrid({
  videos,
  emptyMessage = 'No videos yet.',
}: {
  videos: CourseVideoGridItem[];
  emptyMessage?: string;
}) {
  const router = useRouter();
  const [activeVideo, setActiveVideo] = useState<CourseVideo | null>(null);

  if (videos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <PlayCircle className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
        <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  const handleSelect = (video: CourseVideoGridItem) => {
    if (video.lessonId) {
      router.push(`/student/lessons/${video.lessonId}`);
    } else {
      setActiveVideo(video);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => {
          const duration = formatDuration(video.duration);
          return (
            <button
              key={video.id + (video.lessonId ?? '')}
              type="button"
              onClick={() => handleSelect(video)}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-video bg-slate-900">
                {video.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external thumbnails (YouTube/Cloudinary)
                  <img
                    src={video.thumbnail}
                    alt=""
                    className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <PlayCircle className="h-10 w-10 text-white/70" aria-hidden="true" />
                  </div>
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span
                    className={cn(
                      'flex size-11 items-center justify-center rounded-full bg-slate-950/60 text-white',
                      'transition group-hover:scale-105 group-hover:bg-primary',
                    )}
                  >
                    <PlayCircle className="h-6 w-6" aria-hidden="true" />
                  </span>
                </span>
                {duration && (
                  <span className="absolute right-2 bottom-2 rounded bg-slate-950/75 px-1.5 py-0.5 text-caption font-medium text-white tabular-nums">
                    {duration}
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-medium text-foreground">
                  {video.title}
                </p>
                {video.moduleTitle && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{video.moduleTitle}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </>
  );
}
