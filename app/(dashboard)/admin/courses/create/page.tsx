import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import CreateCourseForm from '@/components/CreateCourseForm';

function mapPeriodTypeToAcademicSystem(
  periodType: string | null | undefined,
): 'YEARLY' | 'SEMESTERLY' | 'TRIMESTERLY' {
  switch (periodType) {
    case 'TERM':
    case 'QUARTER':
      return 'TRIMESTERLY';
    case 'SEMESTER':
    default:
      return 'SEMESTERLY';
  }
}

export default async function CreateCoursePage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const institutions = await prisma.university.findMany({
    where: {
      type: 'UNIVERSITY',
      isActive: true,
      archivedAt: null,
    },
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

  const universities = institutions.map((inst) => ({
    id: inst.id,
    name: inst.name,
    code: inst.shortName || inst.slug || null,
    shortName: inst.shortName,
    academicSystem: mapPeriodTypeToAcademicSystem(inst.periodType),
    programmes: inst.programmes.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
    })),
  }));

  return (
    <div className="max-w-narrow mx-auto">
      <PageHeader title={<>Create Course</>} description={<>Add a new course to your learning platform</>} className="mb-6" />

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <CreateCourseForm universities={universities} />
      </div>
    </div>
  );
}