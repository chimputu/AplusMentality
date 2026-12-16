export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Video, Calendar, Users, Plus } from 'lucide-react';

export default async function LecturerVideosPage() {
  const { userId } = await requireAuth(['LECTURER']);

  let videosData: any[] = [];
  try {
    videosData = await prisma.video.findMany({
      where: { uploadedBy: userId },
      include: {
        course: {
          select: { code: true, title: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.error('[LecturerVideos] Failed to fetch videos:', err);
  }

  const videos = (Array.isArray(videosData) ? videosData : []).map((v: any) => ({
    ...v,
    createdAt: v.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Videos</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Videos you have uploaded
          </p>
        </div>
        <Link
          href="/admin/videos/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" />
          Upload Video
        </Link>
      </div>

      {videos.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Video className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No videos yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Upload your first video to get started
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {videos.map((video: any) => (
            <div
              key={video.id}
              className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 hover:shadow-md transition"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-destructive/10 dark:bg-destructive/10 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Video className="w-6 h-6 text-destructive" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {video.course && (
                      <>
                        <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                          {video.course.code}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {video.course.title}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground line-clamp-1">
                    {video.title}
                  </h3>
                  {video.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {video.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(video.createdAt).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {video.source === 'youtube' ? 'YouTube' : 'Direct'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
