'use client';

import { CourseVideosGrid, type CourseVideoGridItem } from '@/components/course-videos/video-player-modal';

export interface Video {
  id: string;
  title: string;
  description: string | null;
  url: string;
  source?: string | null;
  youtubeId?: string | null;
  thumbnail?: string | null;
  duration?: number | null;
  order?: number | null;
  createdAt: string;
  uploader?: {
    name: string | null;
  } | null;
}

interface VideoListProps {
  videos: Video[];
  isAdmin?: boolean;
}

/**
 * Renders videos as compact 16:9 YouTube-style thumbnail cards via
 * CourseVideosGrid (instead of gigantic full-width live iframes).
 */
export default function VideoList({ videos, isAdmin = false }: VideoListProps) {
  const items: CourseVideoGridItem[] = (Array.isArray(videos) ? videos : []).map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description,
    url: v.url,
    youtubeId: v.youtubeId ?? null,
    thumbnail: v.thumbnail ?? null,
    duration: v.duration ?? null,
    source: v.source ?? null,
    order: v.order ?? null,
    moduleTitle: v.uploader?.name ? `Uploaded by ${v.uploader.name}` : null,
  }));

  return (
    <CourseVideosGrid
      videos={items}
      editable={isAdmin}
      emptyMessage="No videos uploaded yet."
    />
  );
}