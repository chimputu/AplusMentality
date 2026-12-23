'use client';

// Shared course-video presentation: player modal (YouTube/Vimeo iframe or
// native <video>), duration formatting, and the videos grid used on both the
// admin course workspace and the student course page.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Maximize2, Play, PlayCircle, Video as VideoIcon, X } from 'lucide-react';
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
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]+)/,
    /(?:youtu\.be\/)([\w-]+)/,
    /(?:youtube\.com\/embed\/)([\w-]+)/,
    /(?:youtube\.com\/shorts\/)([\w-]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function vimeoIdFromUrl(url: string): string | null {
  const match = url.match(/vimeo\.com\/(\d+)/);
  return match?.[1] ?? null;
}

function getResolvedYouTubeId(video: CourseVideo): string | null {
  return video.youtubeId || extractYouTubeId(video.url);
}

function getVideoType(url: string): string {
  const lower = url.toLowerCase();
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  return 'video/mp4';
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

  const youtubeId = getResolvedYouTubeId(video);
  const vimeoId = !youtubeId ? vimeoIdFromUrl(video.url) : null;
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
              src={appendOriginParam(`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`)}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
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
            >
              <source src={video.url} type={getVideoType(video.url)} />
              Your browser does not support the video tag.
            </video>
          )}
        </div>

        {video.description && (
          <p className="p-4 text-sm whitespace-pre-wrap text-pretty text-muted-foreground">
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

function CourseVideoCard({
  video,
  isPlaying,
  onPlay,
  onExpand,
}: {
  video: CourseVideoGridItem;
  isPlaying: boolean;
  onPlay: () => void;
  onExpand: () => void;
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [previewVideoFailed, setPreviewVideoFailed] = useState(false);

  const youtubeId = getResolvedYouTubeId(video);
  const vimeoId = !youtubeId ? vimeoIdFromUrl(video.url) : null;
  const isYouTube = Boolean(youtubeId) || video.source === 'youtube';
  const duration = formatDuration(video.duration);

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
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
        {isPlaying ? (
          youtubeId ? (
            <iframe
              className="h-full w-full bg-black"
              src={appendOriginParam(`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`)}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : vimeoId ? (
            <iframe
              className="h-full w-full bg-black"
              src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
              title={video.title}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              className="h-full w-full bg-black"
              src={video.url}
              poster={thumbUrl ?? undefined}
              controls
              autoPlay
              preload="metadata"
            >
              <source src={video.url} type={getVideoType(video.url)} />
              Your browser does not support the video tag.
            </video>
          )
        ) : (
          <button
            type="button"
            onClick={onPlay}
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
                <VideoIcon className="h-12 w-12 text-slate-400 dark:text-slate-600" aria-hidden="true" />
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
                    ? 'h-12 w-16 rounded-2xl bg-[#FF0000]/95 group-hover:bg-[#FF0000]'
                    : 'size-13 rounded-full bg-primary/95 group-hover:bg-primary',
                )}
              >
                <Play className="h-6 w-6 fill-current pl-0.5" aria-hidden="true" />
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

      {/* Metadata footer */}
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={onPlay}
            className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-base">
              {video.title}
            </h3>
          </button>
          {!video.lessonId && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={`Open ${video.title} in theater player`}
              title="Open in player"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {video.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {video.description}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          {isYouTube ? (
            <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300">
              YouTube
            </span>
          ) : vimeoId ? (
            <span className="inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              Vimeo
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              Video
            </span>
          )}
          {video.moduleTitle && (
            <span className="truncate text-xs text-muted-foreground">{video.moduleTitle}</span>
          )}
        </div>
      </div>
    </article>
  );
}

export function CourseVideosGrid({
  videos,
  emptyMessage = 'No videos yet.',
}: {
  videos: CourseVideoGridItem[];
  emptyMessage?: string;
}) {
  const router = useRouter();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<CourseVideo | null>(null);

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
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
          />
        ))}
      </div>

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </>
  );
}
