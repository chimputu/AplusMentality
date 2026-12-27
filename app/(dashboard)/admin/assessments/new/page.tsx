'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-shell';

// Assessment creation wizard — multi-step form
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createAssessment } from '@/lib/actions/assessments';
import { listQuestions } from '@/lib/actions/questions';
import { DataSelect } from '@/components/ui/data-select';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { CourseSelect } from '@/components/ui/selects/course-select';
import { SearchInput } from '@/components/ui/search-input';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ClipboardList,
  ExternalLink,
  FileUp,
  Loader2,
} from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

type AssessmentMode = 'NATIVE' | 'GOOGLE_FORM' | 'UPLOADED_PAPER';
type AssessmentType = 'QUIZ' | 'TEST' | 'EXAM' | 'ASSIGNMENT' | 'PRACTICE';

interface Course {
  id: string;
  code: string;
  title: string;
}

interface University {
  id: string;
  name: string;
  code: string;
  academicSystem: 'YEARLY' | 'SEMESTERLY' | 'TRIMESTERLY';
}

interface BankQuestion {
  id: string;
  type: string;
  prompt: string;
  points: number;
  difficulty: number;
}

interface Step1Data {
  mode: AssessmentMode;
}

interface Step2Data {
  title: string;
  description: string;
  type: AssessmentType;
  institutionId: string;
  programmeId: string;
  year: number;
  period: string;
  courseId: string;
  timeLimit: string;
  openAt: string;
  closeAt: string;
  attemptsMax: string;
  keepBestScore: boolean;
  shuffleQs: boolean;
  showAnswersAfter: 'IMMEDIATELY' | 'AFTER_DEADLINE' | 'MANUALLY';
}

interface Step3aData {
  questionIds: string[];
}

interface Step3bData {
  embedUrl: string;
  formUrl: string;
  googleFormEditUrl: string;
  googleFormPrefillUrl: string;
  maxGrade: string;
}

const ASSESSMENT_TYPES: { value: AssessmentType; label: string }[] = [
  { value: 'QUIZ', label: 'Quiz' },
  { value: 'TEST', label: 'Test' },
  { value: 'EXAM', label: 'Exam' },
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'PRACTICE', label: 'Practice' },
];

export default function NewAssessmentPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Source
  const [step1, setStep1] = useState<Step1Data>({ mode: 'NATIVE' });

  // Step 2: Basic info
  const [step2, setStep2] = useState<Step2Data>({
    title: '',
    description: '',
    type: 'QUIZ',
    institutionId: '',
    programmeId: '',
    year: 1,
    period: '',
    courseId: '',
    timeLimit: '',
    openAt: '',
    closeAt: '',
    attemptsMax: '1',
    keepBestScore: true,
    shuffleQs: true,
    showAnswersAfter: 'IMMEDIATELY',
  });

  // Step 3a: Native builder
  const [step3a, setStep3a] = useState<Step3aData>({ questionIds: [] });

  // Step 3b: External config
  const [step3b, setStep3b] = useState<Step3bData>({
    embedUrl: '',
    formUrl: '',
    googleFormEditUrl: '',
    googleFormPrefillUrl: '',
    maxGrade: '100',
  });

  // Step 3c: Uploaded Paper config
  const [step3c, setStep3c] = useState<{
    maxGrade: string;
    maxFileSizeMb: string;
    allowedFileTypes: string[];
  }>({
    maxGrade: '100',
    maxFileSizeMb: '15',
    allowedFileTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  });

  // Data
  const [universities, setUniversities] = useState<University[]>([]);
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionTypeFilter, setQuestionTypeFilter] = useState('');

  // Load universities for academic system lookup
  useEffect(() => {
    async function loadUniversities() {
      try {
        const res = await fetch('/api/admin/universities');
        if (res.ok) {
          const data = await res.json();
          setUniversities(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load universities');
      }
    }
    loadUniversities();
  }, []);

  // Get period options based on selected university's academic system
  const getPeriodOptions = () => {
    const uni = universities.find((u) => u.id === step2.institutionId);
    if (!uni) return [];
    switch (uni.academicSystem) {
      case 'YEARLY':
        return [{ value: '', label: 'Full Year' }];
      case 'SEMESTERLY':
        return [
          { value: '1', label: 'Semester 1' },
          { value: '2', label: 'Semester 2' },
        ];
      case 'TRIMESTERLY':
        return [
          { value: '1', label: 'Trimester 1' },
          { value: '2', label: 'Trimester 2' },
          { value: '3', label: 'Trimester 3' },
        ];
      default:
        return [];
    }
  };

  // Fetch bank questions when course is selected
  useEffect(() => {
    if (!step2.courseId) {
      queueMicrotask(() => { void setBankQuestions([]); });
      return;
    }
    listQuestions({ courseId: step2.courseId })
      .then((data) => setBankQuestions(data.questions || []))
      .catch(() => setBankQuestions([]));
  }, [step2.courseId]);

  const filteredQuestions = bankQuestions.filter((q) => {
    if (q.type === 'FILE_UPLOAD') return false;
    const matchesSearch =
      !questionSearch ||
      q.prompt.toLowerCase().includes(questionSearch.toLowerCase());
    const matchesType =
      !questionTypeFilter || q.type === questionTypeFilter;
    return matchesSearch && matchesType;
  });

  const toggleQuestion = (id: string) => {
    setStep3a((prev) => ({
      ...prev,
      questionIds: prev.questionIds.includes(id)
        ? prev.questionIds.filter((qid) => qid !== id)
        : [...prev.questionIds, id],
    }));
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return true;
      case 2:
        return step2.title.trim().length >= 3 && step2.courseId;
      case 3:
        if (step1.mode === 'NATIVE') return true;
        return step3b.embedUrl.trim() || step3b.formUrl.trim();
      case 4:
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (canProceed()) setStep((s) => s + 1);
  };

  const handleBack = () => setStep((s) => s - 1);

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const isNative = step1.mode === 'NATIVE';

      const data = {
        title: step2.title,
        description: step2.description || undefined,
        type: step2.type,
        courseId: step2.courseId,
        mode: step1.mode,
        timeLimit: step2.timeLimit ? parseInt(step2.timeLimit) : undefined,
        openAt: step2.openAt ? new Date(step2.openAt) : undefined,
        closeAt: step2.closeAt ? new Date(step2.closeAt) : undefined,
        attemptsMax: parseInt(step2.attemptsMax) || 1,
        keepBestScore: step2.keepBestScore,
        shuffleQs: step2.shuffleQs,
        showAnswersAfter: step2.showAnswersAfter,
        isPublished: false,
        questionIds: isNative ? step3a.questionIds : undefined,
        embedUrl: step1.mode === 'GOOGLE_FORM' ? step3b.embedUrl || null : null,
        formUrl: step1.mode === 'GOOGLE_FORM' ? step3b.formUrl || null : null,
        ...(step1.mode === 'GOOGLE_FORM'
          ? {
              googleFormEditUrl: step3b.googleFormEditUrl || null,
              googleFormPrefillUrl: step3b.googleFormPrefillUrl || null,
              maxGrade: step3b.maxGrade ? Number(step3b.maxGrade) : undefined,
            }
          : {}),
        ...(step1.mode === 'UPLOADED_PAPER'
          ? {
              maxGrade: Number(step3c.maxGrade) || 100,
              maxFileSizeMb: Number(step3c.maxFileSizeMb) || 15,
              allowedFileTypes: step3c.allowedFileTypes,
            }
          : {}),
      };

      const result = await createAssessment(data);
      if (result.assessmentId) {
        router.push(`/admin/assessments/${result.assessmentId}`);
      } else {
        setError('Failed to create assessment');
      }
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to create assessment');
    } finally {
      setLoading(false);
    }
  };

  const totalPoints = step3a.questionIds
    .map((id) => bankQuestions.find((q) => q.id === id)?.points || 0)
    .reduce((sum, pts) => sum + pts, 0);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <PageHeader title={<>Create New Assessment</>} description={<>Build a quiz, test, exam, or assignment</>} className="mb-8" />

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          {['Source', 'Basic Info', step1.mode === 'NATIVE' ? 'Questions' : 'External URL', 'Review'].map(
            (label, i) => (
              <div key={i} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    i + 1 < step
                      ? 'bg-green-500 text-white'
                      : i + 1 === step
                      ? 'bg-primary text-white'
                      : 'bg-gray-200 dark:bg-muted text-muted-foreground'
                  }`}
                >
                  {i + 1 < step ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span
                  className={`ml-2 text-sm hidden sm:inline ${
                    i + 1 <= step
                      ? 'text-foreground'
                      : 'text-muted-foreground dark:text-muted-foreground'
                  }`}
                >
                  {label}
                </span>
              </div>
            )
          )}
        </div>
        <div className="h-2 bg-gray-200 dark:bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-lg text-red-700 dark:text-destructive text-sm">
          {error}
        </div>
      )}

      {/* Step 1: Source Chooser */}
      {step === 1 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Choose Assessment Source
          </h2>
          <p className="text-muted-foreground mb-6">
            Will you build this assessment with our native question builder, or
            embed an external form?
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setStep1({ mode: 'NATIVE' })}
              className={`p-6 rounded-xl border-2 text-left transition ${
                step1.mode === 'NATIVE'
                  ? 'border-primary bg-primary-light'
                  : 'border-border hover:border-control-border'
              }`}
            >
              <ClipboardList className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-medium text-foreground mb-1">
                Native Builder
              </h3>
              <p className="text-sm text-muted-foreground">
                Build from your question bank with multiple choice, essays,
                matching, and more.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStep1({ mode: 'GOOGLE_FORM' })}
              className={`p-6 rounded-xl border-2 text-left transition ${
                step1.mode === 'GOOGLE_FORM'
                  ? 'border-primary bg-primary-light'
                  : 'border-border hover:border-control-border'
              }`}
            >
              <ExternalLink className="w-8 h-8 text-green-500 mb-3" />
              <h3 className="font-medium text-foreground mb-1">
                External Form
              </h3>
              <p className="text-sm text-muted-foreground">
                Embed a Google Form, Microsoft Form, or any external assessment
                URL.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStep1({ mode: 'UPLOADED_PAPER' })}
              className={`p-6 rounded-xl border-2 text-left transition ${
                step1.mode === 'UPLOADED_PAPER'
                  ? 'border-primary bg-primary-light'
                  : 'border-border hover:border-control-border'
              }`}
            >
              <FileUp className="w-8 h-8 text-amber-600 mb-3" />
              <h3 className="font-medium text-foreground mb-1">
                Uploaded Paper
              </h3>
              <p className="text-sm text-muted-foreground">
                Upload a PDF or DOCX question paper. Students upload answer
                files privately for manual marking.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Basic Info */}
      {step === 2 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Basic Information
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Title *
              </label>
              <Input className="w-full" type="text" value={step2.title} onChange={(e) => setStep2({ ...step2, title: e.target.value })} placeholder="e.g. Midterm Exam — Week 6" />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Description
              </label>
              <Textarea className="w-full resize-none" value={step2.description} onChange={(e) => setStep2({ ...step2, description: e.target.value }) } placeholder="Instructions for students..." rows={3} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Type *
                </label>
                <select
                  value={step2.type}
                  onChange={(e) =>
                    setStep2({ ...step2, type: e.target.value as AssessmentType })
                  }
                  className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {ASSESSMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <InstitutionSelect
                value={step2.institutionId}
                onChange={(v) => setStep2({ ...step2, institutionId: v, programmeId: '', period: '', courseId: '' })}
                label="University *"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ProgrammeSelect
                institutionId={step2.institutionId}
                value={step2.programmeId}
                onChange={(v) => setStep2({ ...step2, programmeId: v, courseId: '' })}
                label="Programme *"
              />

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Year *
                </label>
                <select
                  value={step2.year}
                  onChange={(e) => setStep2({ ...step2, year: parseInt(e.target.value), courseId: '' })}
                  className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Period *
                </label>
                <select
                  value={step2.period}
                  onChange={(e) => setStep2({ ...step2, period: e.target.value, courseId: '' })}
                  disabled={!step2.institutionId}
                  className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                >
                  <option value="">Select period</option>
                  {getPeriodOptions().map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <CourseSelect
                programmeId={step2.programmeId}
                universityId={step2.institutionId}
                year={step2.year}
                period={step2.period}
                value={step2.courseId}
                onChange={(v) => setStep2({ ...step2, courseId: v })}
                label="Course *"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Time Limit (minutes)
                </label>
                <Input className="w-full" type="number" value={step2.timeLimit} onChange={(e) => setStep2({ ...step2, timeLimit: e.target.value }) } placeholder="e.g. 60" min="1" />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Max Attempts
                </label>
                <Input className="w-full" type="number" value={step2.attemptsMax} onChange={(e) => setStep2({ ...step2, attemptsMax: e.target.value }) } min="1" />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Show Answers
                </label>
                <select
                  value={step2.showAnswersAfter}
                  onChange={(e) =>
                    setStep2({
                      ...step2,
                      showAnswersAfter: e.target.value as never,
                    })
                  }
                  className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="IMMEDIATELY">Immediately</option>
                  <option value="AFTER_DEADLINE">After deadline</option>
                  <option value="MANUALLY">Manually</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Available From
                </label>
                <Input className="w-full" type="datetime-local" value={step2.openAt} onChange={(e) => setStep2({ ...step2, openAt: e.target.value }) } />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Available Until
                </label>
                <Input className="w-full" type="datetime-local" value={step2.closeAt} onChange={(e) => setStep2({ ...step2, closeAt: e.target.value }) } />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="shuffleQs"
                checked={step2.shuffleQs}
                onChange={(e) =>
                  setStep2({ ...step2, shuffleQs: e.target.checked })
                }
                className="rounded border-control-border text-primary focus:ring-ring"
              />
              <label
                htmlFor="shuffleQs"
                className="text-sm text-foreground"
              >
                Shuffle questions for each student
              </label>
            </div>

            <div className="max-w-sm">
              <label
                htmlFor="keepBestScore"
                className="block text-sm font-medium text-foreground mb-1"
              >
                Scoring Policy (Multiple Attempts)
              </label>
              <select
                id="keepBestScore"
                value={step2.keepBestScore ? 'BEST' : 'LATEST'}
                onChange={(e) =>
                  setStep2({ ...step2, keepBestScore: e.target.value === 'BEST' })
                }
                className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="BEST">Keep best score</option>
                <option value="LATEST">Keep latest attempt</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Step 3a: Native Builder */}
      {step === 3 && step1.mode === 'NATIVE' && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Select Questions
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Choose questions from the bank for the selected course.{' '}
            {step3a.questionIds.length} selected, {totalPoints} total points.
          </p>

          {step2.courseId ? (
            <>
              {/* Search & filter */}
              <div className="flex gap-3 mb-4">
                <SearchInput
                  value={questionSearch}
                  onChange={(e) => setQuestionSearch(e.target.value)}
                  placeholder="Search questions..."
                  aria-label="Search questions"
                  className="min-w-0 flex-1"
                />
                <select
                  value={questionTypeFilter}
                  onChange={(e) => setQuestionTypeFilter(e.target.value)}
                  className="px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">All types</option>
                  <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                  <option value="TRUE_FALSE">True/False</option>
                  <option value="FILL_IN_BLANK">Fill in Blank</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                  <option value="NUMERIC">Numeric</option>
                  <option value="MATCHING">Matching</option>
                  <option value="ESSAY">Essay</option>
                </select>
              </div>

              {filteredQuestions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No questions found. Create questions in the{' '}
                  <a
                    href="/admin/questions/new"
                    className="text-primary hover:underline"
                  >
                    question bank
                  </a>
                  .
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {filteredQuestions.map((q) => (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition ${
                        step3a.questionIds.includes(q.id)
                          ? 'border-primary bg-primary-light'
                          : 'border-border hover:border-control-border'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={step3a.questionIds.includes(q.id)}
                        onChange={() => toggleQuestion(q.id)}
                        className="mt-1 rounded border-control-border text-primary focus:ring-ring"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-muted text-muted-foreground dark:text-muted-foreground">
                            {q.type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {q.points} pts
                          </span>
                          <span className="text-xs text-muted-foreground dark:text-muted-foreground">
                            {'★'.repeat(q.difficulty)}
                            {'☆'.repeat(5 - q.difficulty)}
                          </span>
                        </div>
                        <p className="text-sm text-foreground truncate">
                          {q.prompt}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Select a course in the previous step to see available questions.
            </div>
          )}
        </div>
      )}

      {/* Step 3b: External Config */}
      {step === 3 && step1.mode === 'GOOGLE_FORM' && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-1">
            Google Form Configuration
          </h2>
          <p className="text-sm text-muted-foreground mb-5">
            Add a short-answer field named <code className="bg-muted px-1.5 py-0.5 rounded">Student token</code> in your Google Form so submissions sync accurately back to each student.
          </p>

          <div className="space-y-4">
            <div>
              <label htmlFor="gfFormUrl" className="block text-sm font-medium text-foreground mb-1">
                Student Link (Published Form URL)
              </label>
              <Input
                id="gfFormUrl"
                className="w-full"
                type="url"
                value={step3b.formUrl}
                onChange={(e) => setStep3b({ ...step3b, formUrl: e.target.value })}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
              />
              {step3b.formUrl.trim() && !/\/forms\/d\/(e\/)?[a-zA-Z0-9_-]{10,}\/viewform/.test(step3b.formUrl.trim()) ? (
                <p className="text-xs text-destructive mt-1">
                  Use the published responder link ending in <code>/viewform</code> (e.g. https://docs.google.com/forms/d/e/.../viewform).
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">
                  The published link students click to answer the quiz. Do not paste the edit link here.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="gfEditUrl" className="block text-sm font-medium text-foreground mb-1">
                Edit Link (for automatic score sync)
              </label>
              <Input
                id="gfEditUrl"
                className="w-full"
                type="url"
                value={step3b.googleFormEditUrl}
                onChange={(e) => setStep3b({ ...step3b, googleFormEditUrl: e.target.value })}
                placeholder="https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/edit"
              />
              {step3b.googleFormEditUrl.trim() && (/\/forms\/d\/e\//.test(step3b.googleFormEditUrl.trim()) || /^1FAIpQL/i.test(step3b.googleFormEditUrl.trim())) ? (
                <p className="text-xs text-destructive mt-1">
                  This is a published responder link (<code>/d/e/...</code>). Paste the <strong>edit</strong> link (<code>/forms/d/&lt;ID&gt;/edit</code>) so Apps Script <code>FormApp.openById()</code> can open the form.
                </p>
              ) : step3b.googleFormEditUrl.trim() && !/\/forms\/d\/[a-zA-Z0-9_-]{10,}(?:\/|$|\?)/.test(step3b.googleFormEditUrl.trim()) && !/^[a-zA-Z0-9_-]{15,}$/.test(step3b.googleFormEditUrl.trim()) ? (
                <p className="text-xs text-destructive mt-1">
                  Paste the Google Form edit URL (<code>https://docs.google.com/forms/d/&lt;FORM_ID&gt;/edit</code>) or raw edit Form ID.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">
                  Copy the URL from your browser address bar while editing the form. Extracts the editable <code className="bg-muted px-1 rounded">googleFormId</code> required by Apps Script.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="gfPrefillUrl" className="block text-sm font-medium text-foreground mb-1">
                Prefill Link (links responses to students)
              </label>
              <Input
                id="gfPrefillUrl"
                className="w-full"
                type="url"
                value={step3b.googleFormPrefillUrl}
                onChange={(e) => setStep3b({ ...step3b, googleFormPrefillUrl: e.target.value })}
                placeholder="https://docs.google.com/forms/d/e/.../viewform?usp=pp_url&entry.123456789=TOKEN"
              />
              {step3b.googleFormPrefillUrl.trim() && !/(?:^|[?&])entry\.\d+(?:=|$)/.test(step3b.googleFormPrefillUrl.trim()) ? (
                <p className="text-xs text-destructive mt-1">
                  Prefilled link must include an <code>entry.&lt;digits&gt;</code> parameter (or paste <code>entry.&lt;digits&gt;</code> directly).
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">
                  In Google Forms click ⋮ → <strong>Get pre-filled link</strong>, type a placeholder in <strong>Student token</strong>, and paste it here so we can extract <code className="bg-muted px-1 rounded">entry.&lt;id&gt;</code>.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gfEmbedUrl" className="block text-sm font-medium text-foreground mb-1">
                  Embed URL (optional)
                </label>
                <Input
                  id="gfEmbedUrl"
                  className="w-full"
                  type="url"
                  value={step3b.embedUrl}
                  onChange={(e) => setStep3b({ ...step3b, embedUrl: e.target.value })}
                  placeholder="https://docs.google.com/forms/d/e/.../viewform?embedded=true"
                />
              </div>

              <div>
                <label htmlFor="gfMaxGrade" className="block text-sm font-medium text-foreground mb-1">
                  Total Marks
                </label>
                <Input
                  id="gfMaxGrade"
                  className="w-full"
                  type="number"
                  min="1"
                  value={step3b.maxGrade}
                  onChange={(e) => setStep3b({ ...step3b, maxGrade: e.target.value })}
                  placeholder="100"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 3c: Uploaded Paper Config */}
      {step === 3 && step1.mode === 'UPLOADED_PAPER' && (
        <div className="bg-card rounded-xl border border-border p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Uploaded Paper Configuration
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              After creating this assessment, you will upload the PDF or DOCX question paper privately on the next screen.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="paperMaxGrade" className="block text-sm font-medium text-foreground mb-1">
                Total Marks
              </label>
              <Input
                id="paperMaxGrade"
                type="number"
                min="1"
                value={step3c.maxGrade}
                onChange={(e) => setStep3c({ ...step3c, maxGrade: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="paperMaxSize" className="block text-sm font-medium text-foreground mb-1">
                Max File Size (MB)
              </label>
              <Input
                id="paperMaxSize"
                type="number"
                min="1"
                max="100"
                value={step3c.maxFileSizeMb}
                onChange={(e) => setStep3c({ ...step3c, maxFileSizeMb: e.target.value })}
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground mb-2">Allowed Student Answer File Types</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { mime: 'application/pdf', label: 'PDF (.pdf)' },
                { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word (.docx)' },
                { mime: 'application/msword', label: 'Legacy Word (.doc)' },
                { mime: 'image/png', label: 'PNG Image (.png)' },
                { mime: 'image/jpeg', label: 'JPEG Image (.jpg, .jpeg)' },
              ].map((opt) => {
                const checked = step3c.allowedFileTypes.includes(opt.mime);
                return (
                  <label key={opt.mime} className="flex items-center gap-2 p-2.5 rounded-lg border border-border cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? step3c.allowedFileTypes.filter((m) => m !== opt.mime)
                          : [...step3c.allowedFileTypes, opt.mime];
                        setStep3c({ ...step3c, allowedFileTypes: next });
                      }}
                      className="rounded border-control-border text-primary"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Review */}
      {step === 4 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Review & Create
          </h2>

          <div className="space-y-4">
            <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
              <dt className="text-xs font-medium text-muted-foreground uppercase">
                Title
              </dt>
              <dd className="text-foreground font-medium mt-1">
                {step2.title}
              </dd>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Type
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.type.replace(/_/g, ' ')}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Source
                </dt>
                <dd className="text-foreground mt-1">
                  {step1.mode === 'NATIVE' ? 'Native Builder' : 'External Form'}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Course
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.courseId ? `Course ID: ${step2.courseId}` : 'Not selected'}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Time Limit
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.timeLimit ? `${step2.timeLimit} min` : 'No limit'}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Max Attempts
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.attemptsMax}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Shuffle
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.shuffleQs ? 'Yes' : 'No'}
                </dd>
              </div>
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Scoring Policy
                </dt>
                <dd className="text-foreground mt-1">
                  {step2.keepBestScore ? 'Keep best score' : 'Keep latest attempt'}
                </dd>
              </div>
            </div>

            {step1.mode === 'NATIVE' && (
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Questions
                </dt>
                <dd className="text-foreground mt-1">
                  {step3a.questionIds.length} questions selected ({totalPoints}{' '}
                  total points)
                </dd>
                {step3a.questionIds.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {step3a.questionIds.map((id) => {
                      const q = bankQuestions.find((bq) => bq.id === id);
                      return q ? (
                        <li
                          key={id}
                          className="text-sm text-muted-foreground dark:text-muted-foreground truncate"
                        >
                          • {q.prompt}
                        </li>
                      ) : null;
                    })}
                  </ul>
                )}
              </div>
            )}

            {step1.mode === 'GOOGLE_FORM' && step3b.embedUrl && (
              <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  Embed URL
                </dt>
                <dd className="text-foreground mt-1 break-all">
                  {step3b.embedUrl}
                </dd>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        {step > 1 ? (
          <Button variant="ghost" type="button" onClick={handleBack} disabled={loading}>
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        ) : (
          <Link
            href="/admin/assessments"
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-foreground border border-control-border dark:border-border rounded-lg hover:bg-muted dark:hover:bg-muted transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Cancel
          </Link>
        )}

        {step < 4 ? (
          <Button variant="default" type="button" onClick={handleNext} disabled={!canProceed()}>
            Next
            <ArrowRight className="w-4 h-4" />
          </Button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2 text-sm font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Create Assessment
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
