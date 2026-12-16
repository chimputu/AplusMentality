export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import UserManagement from '@/components/UserManagement';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-shell';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default async function AdminLecturersPage() {
  const { role: userRole, user: adminUser } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = userRole === 'SUPER_ADMIN';

  let usersData: any[] = [];
  let institutionsData: any[] = [];
  try {
    const where: any = { role: 'LECTURER' };

    // Strict tenant isolation (fail closed): ADMIN can only see lecturers in their
    // own institution; an ADMIN with no institution sees none (never all).
    if (userRole === 'ADMIN') {
      where.institutionId = adminUser.institutionId ?? '__none__';
    }

    usersData = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        institution: {
          select: {
            id: true,
            name: true,
            shortName: true,
          },
        },
        programme: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        enrollments: {
          include: {
            course: {
              select: {
                title: true,
              },
            },
          },
        },
        courses: {
          select: {
            title: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
            courses: true,
            announcements: true,
            videos: true,
            quizzes: true,
            tests: true,
            assignments: true,
          },
        },
      },
    });
    institutionsData = await prisma.university.findMany({
      where: { isActive: true },
      select: { id: true, name: true, shortName: true },
      orderBy: { name: 'asc' },
    });
  } catch (err) {
    console.error('[AdminLecturers] Failed to fetch lecturers:', err);
  }

  const users = (Array.isArray(usersData) ? usersData : []).map((user) => ({
    ...user,
    createdAt: user.createdAt?.toISOString() ?? new Date().toISOString(),
    enrollments: (Array.isArray(user.enrollments) ? user.enrollments : []).map((enrollment: any) => ({
      ...enrollment,
      enrolledAt: enrollment.enrolledAt?.toISOString() ?? new Date().toISOString(),
    })),
  }));

  return (
    <div className="max-w-wide mx-auto">
      <PageHeader
        title="Lecturers"
        description={
          isSuperAdmin
            ? 'Manage all lecturers across all universities'
            : 'Manage lecturers within your university'
        }
        className="mb-6"
        actions={
          <Link href="/admin/lecturers/new" className={cn(buttonVariants())}>
            <Plus />
            Add Lecturer
          </Link>
        }
      />
      <UserManagement users={users} institutions={institutionsData} adminRole={userRole} />
    </div>
  );
}
