// app/(dashboard)/student/past-papers/page.tsx
'use client';

import { PastPapersBrowser } from '@/components/past-papers/PastPapersBrowser';

export default function StudentPastPapersPage() {
  return <PastPapersBrowser title="Past Papers" includeTutorials />;
}