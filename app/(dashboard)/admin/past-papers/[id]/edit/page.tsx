import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

// app/(dashboard)/admin/past-papers/[id]/edit/page.tsx
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import EditPastPaperForm from './EditPastPaperForm';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditPastPaperPage({ params }: PageProps) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { id } = await params;

  const paper = await prisma.pastPaper.findUnique({
    where: { id },
  });

  if (!paper) {
    notFound();
  }

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href="/admin/past-papers"
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground text-sm mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Past Papers
      </Link>

      <PageHeader title={<>Edit Past Paper</>} description={<>Editing <span className="font-semibold">{paper.title}</span></>} className="mb-6" />

      <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6 md:p-8">
        <EditPastPaperForm
          initialData={{
            id: paper.id,
            title: paper.title,
            description: paper.description || '',
            courseCode: paper.courseCode || '',
            year: paper.year?.toString() || '',
            semester: paper.semester || '',
            category: paper.category,
            fileUrl: paper.fileUrl,
            fileType: paper.fileType || '',
            fileSize: paper.fileSize ?? null,
          }}
        />
      </div>
    </div>
  );
}