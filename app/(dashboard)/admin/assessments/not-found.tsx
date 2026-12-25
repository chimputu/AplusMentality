import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center">
        <div className="text-6xl mb-4">📄</div>
        <h1 className="text-2xl font-bold text-foreground mb-2">
          Assessment Not Found
        </h1>
        <p className="text-muted-foreground mb-6">
          The assessment you&apos;re looking for doesn&apos;t exist or has been removed.
        </p>
        <Link
          href="/admin/assessments"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Assessments
        </Link>
      </div>
    </div>
  );
}
