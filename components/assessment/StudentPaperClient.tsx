'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Upload,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface StudentPaperSubmission {
  id: string;
  attemptNumber: number;
  status: string;
  score: number | null;
  total: number | null;
  percentage: number | null;
  passed: boolean | null;
  gradeLetter: string | null;
  gradePoints: number | null;
  feedback: string | null;
  submittedAt: string;
  releasedAt: string | null;
  files: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    scanState: string;
    uploadedAt: string;
  }[];
}

interface StudentPaperClientProps {
  assessment: {
    id: string;
    title: string;
    description: string | null;
    courseCode: string;
    courseTitle: string;
    maxGrade: number;
    passingScore: number;
    paperFileName: string | null;
    allowedFileTypes: string[];
    maxFileSizeMb: number;
  };
  initialSubmissions: StudentPaperSubmission[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StudentPaperClient({ assessment, initialSubmissions }: StudentPaperClientProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submissions, setSubmissions] = useState<StudentPaperSubmission[]>(initialSubmissions);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    submissionId: string;
    attemptNumber: number;
    submittedAt: string;
    files: { id: string; fileName: string; sizeBytes: number }[];
  } | null>(null);

  async function handleDownloadPaper() {
    setError(null);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/paper/download`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Could not download question paper.');
        return;
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Network error downloading question paper.');
    }
  }

  async function handleDownloadSubmissionFile(fileId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/paper-submissions/${fileId}/download`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Could not download file.');
        return;
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Network error downloading file.');
    }
  }

  async function handleSubmit() {
    if (selectedFiles.length === 0) {
      setError('Please choose at least one answer file to submit.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setReceipt(null);
    try {
      const fd = new FormData();
      for (const file of selectedFiles) {
        fd.append('files', file);
      }

      const res = await fetch(`/api/student/assessments/${assessment.id}/paper-submissions`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.receipt) {
        setError(data.error || 'Upload failed.');
        return;
      }

      setReceipt(data.receipt);
      setSubmissions((prev) => [
        {
          id: data.receipt.submissionId,
          attemptNumber: data.receipt.attemptNumber,
          status: 'PENDING',
          score: null,
          total: assessment.maxGrade,
          percentage: null,
          passed: null,
          gradeLetter: null,
          gradePoints: null,
          feedback: null,
          submittedAt: data.receipt.submittedAt,
          releasedAt: null,
          files: data.receipt.files,
        },
        ...prev,
      ]);
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setError('Network error submitting files.');
    } finally {
      setSubmitting(false);
    }
  }

  const acceptAttr = assessment.allowedFileTypes.join(',');
  const latestReleased = submissions.find((s) => s.status === 'RELEASED') ?? null;
  const passMarkNeeded =
    latestReleased && latestReleased.passed === false && latestReleased.total !== null && latestReleased.score !== null
      ? Math.max(0, Math.ceil(((assessment.passingScore / 100) * latestReleased.total - latestReleased.score) * 100) / 100)
      : null;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-start gap-3">
        <Link href="/student/assessments" className="p-2 rounded-lg hover:bg-muted transition mt-0.5">
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{assessment.title}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {assessment.courseCode} — {assessment.courseTitle} · Uploaded Paper · {assessment.maxGrade} marks
          </p>
        </div>
      </div>

      {assessment.description && (
        <div className="bg-card rounded-xl border border-border p-4 text-sm text-foreground whitespace-pre-wrap">
          {assessment.description}
        </div>
      )}

      {/* Below-50% Pass Mark Not Reached Banner */}
      {latestReleased && latestReleased.passed === false && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <h2 className="font-semibold text-destructive">Pass mark not reached</h2>
              <p className="text-sm text-foreground mt-1">
                Your released score on Attempt #{latestReleased.attemptNumber} is{' '}
                <strong>
                  {latestReleased.score}/{latestReleased.total} ({latestReleased.percentage}% · {latestReleased.gradeLetter})
                </strong>
                . You need <strong>{assessment.passingScore}%</strong> to pass
                {passMarkNeeded !== null ? ` (${passMarkNeeded} more marks needed).` : '.'}
              </p>
            </div>
          </div>
          <Button
            onClick={() => fileInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="shrink-0"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" /> Retake
          </Button>
        </div>
      )}

      {/* Step 1: Download Question Paper */}
      <div className="bg-card rounded-xl border border-border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <FileText className="w-6 h-6 text-primary mt-0.5 flex-shrink-0" />
          <div>
            <h2 className="font-semibold text-foreground">Question Paper</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {assessment.paperFileName || 'No question paper has been uploaded yet.'}
            </p>
          </div>
        </div>
        {assessment.paperFileName && (
          <Button onClick={() => { void handleDownloadPaper(); }} variant="outline">
            <Download className="w-4 h-4 mr-1.5" /> Download Paper
          </Button>
        )}
      </div>

      {/* Step 2: Upload Answer Files */}
      <div className="bg-card rounded-xl border border-border p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-foreground">Submit Answer Files</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Upload one or more files (max {assessment.maxFileSizeMb} MB each). Previous submissions are always kept.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}

        {receipt && (
          <div className="p-4 rounded-lg bg-success-bg border border-success/30 text-sm space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 className="w-4 h-4" />
              <span>Submission Receipt — Attempt #{receipt.attemptNumber}</span>
            </div>
            <p className="text-xs text-foreground">
              Submitted at: <strong>{new Date(receipt.submittedAt).toLocaleString()}</strong>
            </p>
            <p className="text-xs text-foreground">
              Files: {receipt.files.map((f) => `${f.fileName} (${formatBytes(f.sizeBytes)})`).join(', ')}
            </p>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={acceptAttr}
          onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-sm text-muted-foreground file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary file:text-white hover:file:bg-primary-hover"
        />

        {selectedFiles.length > 0 && (
          <ul className="text-xs text-muted-foreground space-y-1">
            {selectedFiles.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                {f.name} ({formatBytes(f.size)})
              </li>
            ))}
          </ul>
        )}

        <Button onClick={() => { void handleSubmit(); }} disabled={submitting || selectedFiles.length === 0}>
          <Upload className="w-4 h-4 mr-1.5" />
          {submitting ? 'Uploading…' : 'Submit Answer Files'}
        </Button>
      </div>

      {/* Submission History */}
      <div className="bg-card rounded-xl border border-border p-5 space-y-4">
        <h2 className="font-semibold text-foreground">Your Submissions ({submissions.length})</h2>
        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have not submitted any files yet.</p>
        ) : (
          <div className="space-y-3">
            {submissions.map((sub) => (
              <div key={sub.id} className="rounded-lg border border-border p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-foreground">Attempt #{sub.attemptNumber}</span>
                    <span className="text-xs text-muted-foreground ml-2">
                      {new Date(sub.submittedAt).toLocaleString()}
                    </span>
                  </div>
                  {sub.status === 'RELEASED' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {sub.score}/{sub.total} · {sub.percentage}% · {sub.gradeLetter} ({sub.gradePoints} pts)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" /> Pending review
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {sub.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => { void handleDownloadSubmissionFile(f.id); }}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline bg-muted/60 px-2.5 py-1 rounded"
                    >
                      <Download className="w-3 h-3" /> {f.fileName}
                    </button>
                  ))}
                </div>

                {sub.status === 'RELEASED' && sub.feedback && (
                  <div className="text-sm text-foreground bg-muted/40 rounded p-3 whitespace-pre-wrap">
                    <span className="text-xs font-medium text-muted-foreground uppercase block mb-1">
                      Feedback
                    </span>
                    {sub.feedback}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
