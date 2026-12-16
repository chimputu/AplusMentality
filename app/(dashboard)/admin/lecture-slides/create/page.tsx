export const dynamic = 'force-dynamic';

import LectureSlideForm from '@/components/LectureSlideForm';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function CreateLectureSlidePage() {
  return (
    <div className="max-w-narrow mx-auto">
      <Link href="/admin/lecture-slides" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Back
      </Link>
      <h1 className="text-2xl font-bold mb-6">Create Lecture Slide</h1>
      <LectureSlideForm />
    </div>
  );
}