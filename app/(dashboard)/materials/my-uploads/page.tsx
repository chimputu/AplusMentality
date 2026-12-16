export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { FileText, Upload } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { MaterialEditForm } from '@/components/materials/MaterialEditForm';
import { MaterialStatusBadge } from '@/components/materials/MaterialStatusBadge';
import { MaterialWithdrawButton } from '@/components/materials/MaterialWithdrawButton';

export default async function MyMaterialUploadsPage() {
  const { user, role } = await requireAuth(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  const materials = await prisma.material.findMany({
    where: { uploaderId: user.clerkId, deletedAt: null },
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      deletedAt: true,
      rejectionReason: true,
      description: true,
      year: true,
      week: true,
      tags: { select: { tag: { select: { name: true } } } },
      createdAt: true,
      course: { select: { code: true, title: true } },
      files: {
        orderBy: { version: 'desc' },
        take: 1,
        select: { id: true, originalName: true, sizeBytes: true, fileState: true, uploadState: true, version: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-primary dark:text-blue-300">Learning library</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">My uploads</h1>
          <p className="mt-2 text-sm text-muted-foreground">Review submission status and feedback. Quarantined files are not downloadable.</p>
        </div>
        <Link href="/materials/contribute" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover">
          <Upload className="h-4 w-4" aria-hidden="true" /> Contribute
        </Link>
      </header>

      {materials.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-control-border bg-white p-8 text-center dark:border-border dark:bg-card sm:p-12">
          <FileText className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-foreground">No uploads yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your submissions and review statuses will appear here.</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {materials.map((material) => {
            const file = material.files[0];
            return (
              <li key={material.id} className="rounded-xl border border-border bg-white p-4 dark:border-gray-800 dark:bg-card sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words font-semibold text-foreground">{material.title}</h2>
                      <MaterialStatusBadge status={material.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {material.type.replaceAll('_', ' ').toLowerCase()}
                      {material.course ? ` · ${material.course.code} — ${material.course.title}` : ''}
                      {file ? ` · ${file.originalName}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      File security: {file?.fileState ?? 'No file'}
                      {file?.fileState !== 'CLEAN'
                        ? ' — unavailable until a clean scan result'
                        : material.status === 'PUBLISHED' ? ' — clean' : ' — clean, awaiting publication'}
                    </p>
                    {material.rejectionReason && (
                      <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                        Review feedback: {material.rejectionReason}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">Submitted {material.createdAt.toLocaleDateString()}</p>
                  </div>
                  {(material.status === 'PENDING_REVIEW' || (material.status === 'ARCHIVED' && !material.deletedAt)) && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      {material.status === 'PENDING_REVIEW' && (
                        <>
                          <MaterialEditForm
                            materialId={material.id}
                            title={material.title}
                            description={material.description}
                            year={material.year}
                            week={material.week}
                            tags={material.tags.map(({ tag }) => tag.name)}
                          />
                          <Link href={`/materials/contribute?replace=${encodeURIComponent(material.id)}`} className="inline-flex min-h-11 items-center rounded-lg border border-blue-300 px-3 py-2 text-sm font-medium text-primary hover:bg-primary-light dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/30">
                            Replace file
                          </Link>
                        </>
                      )}
                      <MaterialWithdrawButton materialId={material.id} cleanupPending={material.status === 'ARCHIVED'} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Signed-in role: {role.toLowerCase().replaceAll('_', ' ')}</p>
    </main>
  );
}