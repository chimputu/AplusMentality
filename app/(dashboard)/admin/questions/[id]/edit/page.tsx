import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { notFound, redirect } from 'next/navigation';
import { getQuestion, updateQuestion } from '@/lib/actions/questions';
import { QuestionForm } from '@/app/(dashboard)/admin/questions/components/question-form';
import { toast } from 'sonner';

export default async function EditQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { id } = await params;
  const question = await getQuestion(id).catch((): null => null);
  if (!question) notFound();

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={<>Edit Question</>} description={<>Update question details</>} className="mb-6" />

      <QuestionForm
        question={question}
        onSubmit={async (data: Record<string, unknown>) => {
          try {
            await updateQuestion(id, data);
            redirect('/admin/questions');
          } catch (err: unknown) {
            throw err;
          }
        }}
      />
    </div>
  );
}
