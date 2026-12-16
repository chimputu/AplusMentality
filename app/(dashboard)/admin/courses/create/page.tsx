import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import CreateCourseForm from '@/components/CreateCourseForm';

export default async function CreateCoursePage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  let universities: any[] = [];
  try {
    // Load universities server-side to avoid client-side auth issues
    universities = await prisma.university.findMany({
      orderBy: { name: 'asc' },
      include: {
        programmes: {
          orderBy: { name: 'asc' },
        },
      },
    });
  } catch (err) {
    console.error('[CreateCourse] Failed to fetch universities:', err);
  }

  return (
    <div className="max-w-narrow mx-auto">
      <PageHeader title={<>Create Course</>} description={<>Add a new course to your learning platform</>} className="mb-6" />

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <CreateCourseForm universities={universities} />
      </div>
    </div>
  );
}