export const dynamic = 'force-dynamic';

// app/(dashboard)/student/tests/[id]/page.tsx
import { requireAuth } from '@/lib/auth';
import { getScopeContext, isResourceInScope } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Clock, FileCheck, ExternalLink, Download } from 'lucide-react';
import TestSubmitButton from '@/components/TestSubmitButton';

interface PageProps {
  params: Promise<{ id: string }>;
}

/**
 * Wraps a PDF URL with Google Docs Viewer for reliable inline display.
 * Works across all browsers — Windows, Mac, Android, iOS.
 */
function getGoogleDocsViewerUrl(fileUrl: string): string {
  const encoded = encodeURIComponent(fileUrl);
  return `https://docs.google.com/viewer?url=${encoded}&embedded=true`;
}

export default async function StudentTakeTestPage({ params }: PageProps) {
  const { userId } = await requireAuth(['STUDENT']);
  const { id } = await params;

  // SECURITY: Resolve user's academic scope to prevent IDOR
  const scope = await getScopeContext();

  let test: any = null;
  try {
    test = await prisma.test.findUnique({
      where: { id },
      include: {
        course: { select: { programme: { select: { institutionId: true } } } },
        creator: { select: { name: true } },
        submissions: {
          where: { userId },
          select: { id: true, score: true, status: true, submittedAt: true },
        },
      },
    });
  } catch (err) {
    console.error('[StudentTakeTest] Failed to fetch test:', err);
  }

  if (!test || !test.isPublished) {
    notFound();
  }

  // SECURITY: Block if the test's course is not in the user's scope
  if (!isResourceInScope(scope, test.course?.programme?.institutionId ?? null)) {
    notFound();
  }

  const hasSubmitted = test.submissions.length > 0;

  if (hasSubmitted) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <FileCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-foreground">
          You have already submitted this test
        </h2>
        <Link
          href={`/student/tests/${id}/results`}
          className="inline-block mt-4 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
        >
          View Results →
        </Link>
      </div>
    );
  }

  const isExpired = test.dueDate && new Date(test.dueDate) < new Date();
  const isGoogleForm = !!(
    test.contentType === 'google_form' ||
    (!test.contentType && test.embedUrl)
  );
  const isPDF = test.contentType === 'pdf';
  const isImage = test.contentType === 'image';
  const isPastPaper = test.contentType === 'past_paper';

  // ⭐ Compute the preview URL — Google Docs Viewer for PDFs
  const pdfPreviewUrl =
    isPDF && test.fileUrl ? getGoogleDocsViewerUrl(test.fileUrl) : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href="/student/tests"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Tests
      </Link>

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h1 className="text-2xl font-bold text-foreground">{test.title}</h1>
        {test.description && (
          <p className="text-muted-foreground dark:text-gray-300 mt-2">{test.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-4 mt-4 text-sm text-muted-foreground">
          <span>Created by {test.creator?.name || 'Unknown'}</span>
          {test.maxScore && <span>Max Score: {test.maxScore}</span>}
          {test.dueDate && (
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" /> Due: {new Date(test.dueDate).toLocaleString()}
            </span>
          )}
          {isExpired && <span className="text-destructive font-medium">Expired</span>}
        </div>
      </div>

      {isExpired ? (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-warning/30 dark:border-yellow-700 rounded-lg p-6 text-center">
          <p className="text-yellow-700 dark:text-warning">This test is no longer available.</p>
        </div>
      ) : (
        <>
          <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">Test</h2>
            <div className="aspect-video w-full bg-muted dark:bg-gray-700 rounded-lg overflow-hidden">
              {/* Google Form embed */}
              {isGoogleForm && test.embedUrl && (
                <iframe
                  src={test.embedUrl}
                  className="w-full h-full"
                  allowFullScreen
                  title={test.title}
                />
              )}

              {/* PDF via Google Docs Viewer */}
              {isPDF && pdfPreviewUrl && (
                <iframe
                  src={pdfPreviewUrl}
                  className="w-full h-full"
                  title={test.title}
                />
              )}

              {/* Image */}
              {isImage && test.fileUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={test.fileUrl}
                  alt={test.title}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* PDF action buttons */}
            {isPDF && test.fileUrl && (
              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <a
                  href={getGoogleDocsViewerUrl(test.fileUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover text-white px-5 py-3 sm:py-2 rounded-lg text-sm font-medium transition w-full sm:w-auto"
                >
                  <ExternalLink className="w-4 h-4" /> Open in new tab
                </a>
                <a
                  href={test.fileUrl}
                  download
                  className="inline-flex items-center justify-center gap-2 bg-muted dark:bg-gray-700 hover:bg-muted dark:hover:bg-gray-600 text-foreground border border-border dark:border-gray-600 px-5 py-3 sm:py-2 rounded-lg text-sm font-medium transition w-full sm:w-auto"
                >
                  <Download className="w-4 h-4" /> Download
                </a>
              </div>
            )}

            <p className="text-sm text-muted-foreground mt-3 text-center">
              {isGoogleForm
                ? 'Complete the test above, then click the button below to submit.'
                : 'Review the content above, then click the button below to submit.'}
            </p>
          </div>

          {!isPastPaper && (
            <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
              <TestSubmitButton
                testId={test.id}
                formUrl={test.formUrl || ''}
                isGoogleForm={isGoogleForm}
              />
            </div>
          )}

          {isPastPaper && (
            <div className="bg-primary-light border border-primary/30 dark:border-primary/30 rounded-xl p-6 text-center">
              <p className="text-primary dark:text-blue-300 font-medium">
                📄 This is a past paper. Use it for revision.
              </p>
              {test.fileUrl && (
                <a
                  href={getGoogleDocsViewerUrl(test.fileUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-4 bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover transition"
                >
                  📖 Open Past Paper
                </a>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}