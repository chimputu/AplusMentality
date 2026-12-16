import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Megaphone, Calendar, User } from 'lucide-react';

export default async function TutorAnnouncementsPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  let announcementsData: any[] = [];
  try {
    announcementsData = await prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        author: {
          select: { name: true },
        },
      },
    });
  } catch (err) {
    console.error('[TutorAnnouncements] Failed to fetch announcements:', err);
  }

  const announcements = (Array.isArray(announcementsData) ? announcementsData : []).map((a: any) => ({
    ...a,
    createdAt: a.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Announcements</>} description={<>Stay updated with the latest announcements</>} className="mb-6" />

      {announcements.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Megaphone className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No announcements
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Announcements will appear here when they are published
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((announcement: any) => (
            <div
              key={announcement.id}
              className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 hover:shadow-md transition"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-lg flex items-center justify-center flex-shrink-0">
                  <Megaphone className="w-5 h-5 text-primary dark:text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">
                    {announcement.title}
                  </h3>
                  <p className="text-sm text-muted-foreground dark:text-gray-300 mt-2 whitespace-pre-wrap">
                    {announcement.content}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {announcement.author?.name || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(announcement.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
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
