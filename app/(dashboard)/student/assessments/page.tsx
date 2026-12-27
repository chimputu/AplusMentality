// app/(dashboard)/student/assessments/page.tsx
'use client';
import { Button } from '@/components/ui/button';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileCheck,
  FileQuestion,
  ClipboardList,
  GraduationCap,
  Play,
  RotateCcw,
  Award,
  Clock,
  ExternalLink,
} from 'lucide-react';

type AssessmentMode = 'GOOGLE_FORM' | 'NATIVE' | 'UPLOADED_PAPER';
type AssessmentType = 'QUIZ' | 'TEST' | 'EXAM' | 'ASSIGNMENT';

interface Assessment {
  id: string;
  title: string;
  type: AssessmentType;
  mode: AssessmentMode;
  isPublished: boolean;
  formUrl: string | null;
  attemptsMax: number;
  keepBestScore?: boolean;
  passingScore: number;
  timeLimit: number | null;
  dueDate: string | null;
  courseId: string;
  course: {
    id: string;
    code: string;
    title: string;
  };
  _count: {
    questions: number;
    attempts: number;
  };
  countingAttempt?: {
    id: string;
    score: number | null;
    percentage: number | null;
    passed: boolean | null;
    isBest: boolean;
    submittedAt: string | null;
  } | null;
  attempts: Array<{
    id: string;
    score: number | null;
    percentage: number | null;
    passed: boolean | null;
    isBest: boolean;
    submittedAt: string | null;
  }>;
  latestFormResponse?: {
    id: string;
    status: string;
    score: number | null;
    total: number | null;
    percentage: number | null;
    passed: boolean | null;
    gradeLetter: string | null;
    gradePoints: number | null;
    hasManual: boolean;
    submittedAt: string;
    syncedAt: string | null;
  } | null;
}

const typeIcons: Record<AssessmentType, React.ComponentType<{ className?: string }>> = {
  QUIZ: FileQuestion,
  TEST: FileCheck,
  EXAM: GraduationCap,
  ASSIGNMENT: ClipboardList,
};

const typeLabels: Record<AssessmentType, string> = {
  QUIZ: 'Quiz',
  TEST: 'Test',
  EXAM: 'Exam',
  ASSIGNMENT: 'Assignment',
};

export default function StudentAssessmentsPage() {
  const router = useRouter();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  async function fetchAssessments() {
    const res = await fetch('/api/student/assessments');
    if (res.ok) {
      const data = await res.json();
      setAssessments(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    queueMicrotask(() => { void fetchAssessments(); });
  }, []);

  function handleStart(assessmentId: string) {
    router.push(`/assessments/${assessmentId}`);
  }

  async function handleOpenForm(assessment: Assessment) {
    setLaunchingId(assessment.id);
    try {
      const res = await fetch(`/api/student/assessments/${assessment.id}/google-form-url`);
      if (res.ok) {
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.open(data.url, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      if (assessment.formUrl) {
        window.open(assessment.formUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setLaunchingId(null);
    }
  }

  function getBestAttempt(assessment: Assessment) {
    if (assessment.countingAttempt) return assessment.countingAttempt;
    if (assessment.keepBestScore === false) {
      return assessment.attempts[0] || null;
    }
    return assessment.attempts.find(a => a.isBest) || assessment.attempts[0] || null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Assessments</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {assessments.length} assessments available
        </p>
      </div>

      {/* Assessments List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : assessments.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border border-border">
          <FileCheck className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">No assessments available</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Check back later for new assessments.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {assessments.map(assessment => {
            const TypeIcon = typeIcons[assessment.type] || FileCheck;
            const bestAttempt = getBestAttempt(assessment);
            const formResp = assessment.latestFormResponse ?? null;

            return (
              <div
                key={assessment.id}
                className="bg-card rounded-xl border border-border p-5 hover:shadow-sm transition"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-primary-light dark:bg-info-bg rounded-lg flex items-center justify-center flex-shrink-0">
                      <TypeIcon className="w-5 h-5 text-primary dark:text-primary" />
                    </div>
                    <div>
                      <h3 className="font-medium text-foreground">
                        {assessment.title}
                      </h3>
                      <div className="flex items-center space-x-3 text-sm text-muted-foreground mt-1">
                        <span>{typeLabels[assessment.type]}</span>
                        <span>·</span>
                        <span>{assessment.course?.code} {assessment.course?.title}</span>
                        {assessment.mode === 'NATIVE' && (
                          <>
                            <span>·</span>
                            <span>{assessment._count.questions} questions</span>
                          </>
                        )}
                      </div>

                      {/* Meta info */}
                      <div className="flex items-center space-x-4 text-xs text-muted-foreground mt-2">
                        {assessment.timeLimit && (
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>{assessment.timeLimit} min</span>
                          </span>
                        )}
                        {assessment.dueDate && (
                          <span>Due: {new Date(assessment.dueDate).toLocaleDateString()}</span>
                        )}
                        <span>Max attempts: {assessment.attemptsMax || '∞'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="flex items-center space-x-2">
                    {assessment.mode === 'NATIVE' && bestAttempt?.submittedAt && (
                      <div className="text-right mr-3">
                        {bestAttempt.percentage !== null && (
                          <div className="flex items-center space-x-1 text-sm">
                            <Award className="w-4 h-4 text-primary" />
                            <span className={`font-semibold ${
                              bestAttempt.passed
                                ? 'text-success'
                                : 'text-destructive'
                            }`}>
                              {bestAttempt.percentage}%
                            </span>
                          </div>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {assessment.keepBestScore === false ? 'Latest score' : 'Best score'}
                        </span>
                      </div>
                    )}

                    {assessment.mode === 'GOOGLE_FORM' && formResp && (
                      <div className="text-right mr-3">
                        {formResp.status === 'PENDING' || formResp.percentage === null ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                            <Clock className="w-3.5 h-3.5" /> Pending
                          </span>
                        ) : formResp.status === 'PROVISIONAL' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-info-bg text-primary">
                            {formResp.percentage}% · Provisional
                          </span>
                        ) : (
                          <div>
                            <div className="flex items-center justify-end space-x-1 text-sm">
                              <Award className="w-4 h-4 text-primary" />
                              <span className={`font-semibold ${
                                formResp.passed ? 'text-success' : 'text-destructive'
                              }`}>
                                {formResp.percentage}%{formResp.gradeLetter ? ` (${formResp.gradeLetter})` : ''}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {formResp.passed ? 'Passed' : 'Not reached'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {assessment.mode === 'NATIVE' ? (
                      <button
                        onClick={() => handleStart(assessment.id)}
                        className="flex items-center space-x-2 bg-primary text-white hover:bg-primary-hover rounded-lg px-4 py-2 text-sm transition"
                      >
                        {bestAttempt?.submittedAt ? (
                          <>
                            <RotateCcw className="w-4 h-4" />
                            <span>Retake</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Start</span>
                          </>
                        )}
                      </button>
                    ) : assessment.mode === 'UPLOADED_PAPER' ? (
                      <Button
                        variant="outline"
                        className="space-x-2"
                        onClick={() => router.push(`/student/assessments/${assessment.id}/paper`)}
                      >
                        <FileCheck className="w-4 h-4" />
                        <span>Open Paper</span>
                      </Button>
                    ) : (
                      assessment.formUrl && (
                        <Button
                          variant="outline"
                          className="space-x-2"
                          disabled={launchingId === assessment.id}
                          onClick={() => { void handleOpenForm(assessment); }}
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>{launchingId === assessment.id ? 'Opening…' : 'Open Form'}</span>
                        </Button>
                      )
                    )}
                  </div>
                </div>

                {/* Mode Badge */}
                <div className="mt-3">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    assessment.mode === 'NATIVE'
                      ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400'
                      : assessment.mode === 'UPLOADED_PAPER'
                      ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
                      : 'bg-success-bg dark:bg-success-bg text-success dark:text-success'
                  }`}>
                    {assessment.mode === 'NATIVE'
                      ? 'Native'
                      : assessment.mode === 'UPLOADED_PAPER'
                      ? 'Uploaded Paper'
                      : 'Google Form'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
