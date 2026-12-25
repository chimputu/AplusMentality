'use client';
import { useState } from 'react';
import { Video as VideoIcon, Film, Calendar, User, AlertCircle } from 'lucide-react';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

interface VideoItem {
  id: string;
  title: string;
  description: string | null;
  url: string;
  source?: string | null;
  youtubeId?: string | null;
  createdAt: string;
  uploader: { name: string | null } | null;
}

interface StudentVideoListProps {
  videos: VideoItem[];
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]+)/,
    /(?:youtu\.be\/)([\w-]+)/,
    /(?:youtube\.com\/embed\/)([\w-]+)/,
    /(?:youtube\.com\/shorts\/)([\w-]+)/,
  ];
  for (const p of patterns) {
    const match = url.match(p);
    if (match) return match[1];
  }
  return null;
}

export default function StudentVideoList({ videos }: StudentVideoListProps) {
  const [failedVideos, setFailedVideos] = useState<Set<string>>(new Set());
  const origin = useWindowOrigin();

  const isYouTube = (video: VideoItem) => {
    if (video.source === 'youtube') return true;
    if (video.youtubeId) return true;
    return video.url?.includes('youtube.com') || video.url?.includes('youtu.be');
  };

  const handleVideoError = (id: string) => {
    setFailedVideos((prev) => new Set(prev).add(id));
  };

  if (videos.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/50 rounded-xl">
        <VideoIcon className="w-16 h-16 text-foreground dark:text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground">No videos available</h3>
        <p className="text-muted-foreground text-sm mt-1">Check back later for new videos.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {videos.map((video) => {
        const isYoutube = isYouTube(video);
        const youtubeId = video.youtubeId || extractYouTubeId(video.url);
        const hasFailed = failedVideos.has(video.id);
        const externalLink = youtubeId
          ? `https://www.youtube.com/watch?v=${youtubeId}`
          : video.url;

        return (
          <div
            key={video.id}
            className="flex h-[320px] flex-col bg-card rounded-2xl shadow-xs border border-border overflow-hidden hover:shadow-md transition group"
          >
            {/* Video Player — 60% height */}
            <div className="relative h-[60%] w-full shrink-0 bg-black">
              {isYoutube && youtubeId ? (
                <iframe
                  src={youtubeSrcWithOrigin(`https://www.youtube.com/embed/${youtubeId}?rel=0&playsinline=1`, origin)}
                  title={video.title}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="absolute top-0 left-0 w-full h-full"
                />
              ) : hasFailed ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-white bg-slate-950 p-4 text-center">
                  <AlertCircle className="w-7 h-7 text-red-400" />
                  <p className="text-xs font-medium">Video unavailable here</p>
                  {externalLink && (
                    <a
                      href={externalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
                    >
                      Open video
                    </a>
                  )}
                </div>
              ) : (
                <video
                  key={video.url}
                  src={video.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full"
                  onError={() => handleVideoError(video.id)}
                >
                  Your browser does not support the video tag.
                </video>
              )}

              {/* Source Badge */}
              <div className="pointer-events-none absolute top-2 right-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 ${
                  isYoutube
                    ? 'bg-red-600 text-white'
                    : 'bg-primary text-white'
                }`}>
                  <Film className="w-3 h-3" />
                  {isYoutube ? 'YouTube' : 'Video'}
                </span>
              </div>
            </div>

            {/* Video Info — 40% height */}
            <div className="flex h-[40%] flex-col justify-between p-3.5">
              <div className="min-h-0">
                <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">
                  {video.title}
                </h3>
                {video.description && (
                  <p className="text-xs text-muted-foreground line-clamp-1 mt-1">
                    {video.description}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                  <User className="w-3 h-3 shrink-0" />
                  <span className="truncate">{video.uploader?.name || 'Unknown'}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(video.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}