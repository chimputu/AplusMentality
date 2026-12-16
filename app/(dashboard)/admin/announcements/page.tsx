import { PageHeader } from '@/components/ui/page-shell';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import CreateAnnouncementForm from '@/components/CreateAnnouncementForm';
import AnnouncementList from '@/components/AnnouncementList';

export const dynamic = 'force-dynamic';

export default async function AdminAnnouncementsPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)

  // ✅ Fetch data
  let announcementsData: any[] = [];
  try {
    announcementsData = await prisma.announcement.findMany({
      include: {
        author: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.error('[AdminAnnouncements] Failed to fetch announcements:', err);
  }

  // ✅ Convert Date to string for the component
  const announcements = (Array.isArray(announcementsData) ? announcementsData : []).map((a) => ({
    ...a,
    createdAt: a.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={<>Announcements</>} description={<>Create and manage announcements</>} className="mb-6" />

      <Card className="mb-8">
        <CardHeader className="pb-4">
          <h2 className="text-h2 font-semibold text-foreground">Create New Announcement</h2>
        </CardHeader>
        <CardContent>
          <CreateAnnouncementForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <h2 className="text-h2 font-semibold text-foreground">All Announcements</h2>
        </CardHeader>
        <CardContent>
          <AnnouncementList announcements={announcements} isAdmin={true} />
        </CardContent>
      </Card>
    </div>
  );
}