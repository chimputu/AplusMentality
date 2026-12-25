import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { createQuestion } from '@/lib/actions/questions';
import { QuestionForm } from '@/app/(dashboard)/admin/questions/components/question-form';

export default async function NewQuestionPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={<>New Question</>} description={<>Create a new question for the question bank</>} className="mb-6" />

      <QuestionForm
        onSubmit={async (data: Record<string, unknown>) => {
          try {
            await createQuestion(data);
            redirect('/admin/questions');
          } catch (err: unknown) {
            throw err;
          }
        }}
      />
    </div>
  );
}
