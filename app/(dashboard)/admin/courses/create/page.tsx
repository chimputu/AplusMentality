import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import CreateCourseForm from '@/components/CreateCourseForm';

export default async function CreateCoursePage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const universities = await prisma.university.findMany({
    orderBy: { name: 'asc' },
    include: {
      programmes: {
        orderBy: { name: 'asc' },
      },
    },
  }).catch((err: unknown) => {
    console.error('[CreateCourse] Failed to fetch universities:', err);
    return [];
  });

  return (
    <div className="max-w-narrow mx-auto">
      <PageHeader title={<>Create Course</>} description={<>Add a new course to your learning platform</>} className="mb-6" />

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <CreateCourseForm universities={universities as never} />
      </div>
    </div>
  );
}