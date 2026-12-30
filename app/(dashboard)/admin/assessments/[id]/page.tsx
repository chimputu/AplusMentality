'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

// Assessment builder/edit page — view and manage an existing assessment
import { useState, useEffect } from 'react';
import { use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { formatDate, formatDateTime } from '@/lib/date-format';
import {
  getAssessment,
  updateAssessment,
  publishAssessment,
  unpublishAssessment,
  deleteAssessment,
  addQuestionToAssessment,
  removeQuestionFromAssessment,
  reorderAssessmentQuestions,
} from '@/lib/actions/assessments';
import { listQuestions } from '@/lib/actions/questions';
import { SearchInput } from '@/components/ui/search-input';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Plus,
  Eye,
  EyeOff,
  BarChart3,
  GraduationCap,
  Settings,
  X,
  Check,
  Loader2,
  ChevronUp,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import ConfirmModal from '@/components/ui/confirm-modal';

type Assessment = Awaited<ReturnType<typeof getAssessment>>;

interface AssessmentEditData {
  title: string;
  description: string;
  timeLimit: string | number;
  openAt: string;
  closeAt: string;
  attemptsMax: number;
  keepBestScore: boolean;
  shuffleQs: boolean;
  showAnswersAfter: Assessment['showAnswersAfter'];
  formUrl: string;
  googleFormEditUrl: string;
  googleFormPrefillUrl: string;
  embedUrl: string;
  maxGrade: string | number;
}

interface BankQuestion {
  id: string;
  type: string;
  prompt: string;
  points: number;
  difficulty: number;
}

export default function AssessmentBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'settings' | 'questions' | 'attempts'>('settings');
  const [editing, setEditing] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [questionSearch, setQuestionSearch] = useState('');
  const [editData, setEditData] = useState<AssessmentEditData>({
    title: '',
    description: '',
    timeLimit: '',
    openAt: '',
    closeAt: '',
    attemptsMax: 1,
    keepBestScore: true,
    shuffleQs: false,
    showAnswersAfter: 'IMMEDIATELY',
    formUrl: '',
    googleFormEditUrl: '',
    googleFormPrefillUrl: '',
    embedUrl: '',
    maxGrade: 100,
  });
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingRemoveQuestionId, setPendingRemoveQuestionId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchAssessment();
  }, [id]);

  async function fetchAssessment() {
    try {
      const data = await getAssessment(id);
      setAssessment(data);
      setEditData({
        title: data.title,
        description: data.description || '',
        timeLimit: data.timeLimit || '',
        openAt: data.openAt ? new Date(data.openAt).toISOString().slice(0, 16) : '',
        closeAt: data.closeAt ? new Date(data.closeAt).toISOString().slice(0, 16) : '',
        attemptsMax: data.attemptsMax,
        keepBestScore: data.keepBestScore ?? true,
        shuffleQs: data.shuffleQs,
        showAnswersAfter: data.showAnswersAfter,
        formUrl: data.formUrl || '',
        googleFormEditUrl: data.googleFormEditUrl || '',
        googleFormPrefillUrl: data.googleFormPrefillEntryId || '',
        embedUrl: data.embedUrl || '',
        maxGrade: data.maxGrade ?? 100,
      });
    } catch {
      setError('Failed to load assessment');
    } finally {
      setLoading(false);
    }
  }

  // Fetch bank questions for add dialog
  useEffect(() => {
    if (!showAddDialog || !assessment) return;
    listQuestions({ courseId: assessment.courseId })
      .then((data) => setBankQuestions(data.questions || []))
      .catch(() => setBankQuestions([]));
  }, [showAddDialog, assessment]);

  const filteredBankQuestions = bankQuestions.filter(
    (q) =>
      q.type !== 'FILE_UPLOAD' &&
      (!questionSearch || q.prompt.toLowerCase().includes(questionSearch.toLowerCase()))
  );

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await updateAssessment(id, {
        title: editData.title,
        description: editData.description,
        timeLimit: editData.timeLimit ? parseInt(String(editData.timeLimit)) : undefined,
        openAt: editData.openAt ? new Date(editData.openAt) : undefined,
        closeAt: editData.closeAt ? new Date(editData.closeAt) : undefined,
        attemptsMax: editData.attemptsMax,
        keepBestScore: editData.keepBestScore,
        shuffleQs: editData.shuffleQs,
        showAnswersAfter: editData.showAnswersAfter,
        ...(assessment?.mode === 'GOOGLE_FORM'
          ? {
              formUrl: editData.formUrl || null,
              googleFormEditUrl: editData.googleFormEditUrl || null,
              googleFormPrefillUrl: editData.googleFormPrefillUrl || null,
              embedUrl: editData.embedUrl || null,
              maxGrade: editData.maxGrade ? Number(editData.maxGrade) : 100,
            }
          : {}),
      });
      setEditing(false);
      fetchAssessment();
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    try {
      if (assessment?.isPublished) {
        await unpublishAssessment(id);
      } else {
        await publishAssessment(id);
      }
      fetchAssessment();
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to update publish status');
    }
  }

  async function handleDelete() {
    try {
      await deleteAssessment(id);
      router.push('/admin/assessments');
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to delete');
    }
  }

  async function handleAddQuestion(bankQuestionId: string) {
    try {
      await addQuestionToAssessment(id, bankQuestionId);
      setShowAddDialog(false);
      fetchAssessment();
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to add question');
    }
  }

  async function handleRemoveQuestion(questionId: string) {
    try {
      await removeQuestionFromAssessment(id, questionId);
      fetchAssessment();
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to remove question');
    }
  }

  async function handleMoveQuestion(questionId: string, direction: 'up' | 'down') {
    if (!assessment) return;
    const questions = [...assessment.questions];
    const idx = questions.findIndex((q) => q.id === questionId);
    if (idx === -1) return;
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === questions.length - 1) return;

    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    [questions[idx], questions[swapIdx]] = [questions[swapIdx], questions[idx]];

    try {
      const orderedIds = questions.map((q) => q.id);
      await reorderAssessmentQuestions(id, orderedIds);
      fetchAssessment();
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to reorder');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Assessment not found</p>
        <Link href="/admin/assessments" className="text-primary hover:underline mt-2 inline-block">
          Back to assessments
        </Link>
      </div>
    );
  }

  const totalPoints = assessment.questions.reduce((sum: number, q: { points: number }) => sum + q.points, 0);
  const typeColors: Record<string, string> = {
    MULTIPLE_CHOICE: 'bg-info-bg text-primary dark:bg-info-bg dark:text-blue-300',
    TRUE_FALSE: 'bg-success-bg text-success dark:bg-success-bg dark:text-green-300',
    FILL_IN_BLANK: 'bg-info-bg text-primary dark:bg-info-bg dark:text-blue-300',
    SHORT_ANSWER: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    NUMERIC: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300',
    MATCHING: 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300',
    ESSAY: 'bg-muted text-gray-800 dark:bg-input/30 dark:text-foreground',
    FILE_UPLOAD: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  };

  return (
    <div className="max-w-page mx-auto">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Assessments', href: '/admin/assessments' },
          { label: assessment.title },
        ]}
      />

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/assessments"
            className="p-2 rounded-lg hover:bg-muted transition"
          >
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {assessment.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {assessment.course.code} — {assessment.course.title} ·{' '}
              {assessment.type.replace(/_/g, ' ')} · {assessment.mode === 'NATIVE' ? 'Native' : 'External'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {assessment.isPublished ? (
            <span className="px-3 py-1 text-xs font-medium rounded-full bg-success-bg text-success dark:bg-success-bg dark:text-green-300">
              Published
            </span>
          ) : (
            <span className="px-3 py-1 text-xs font-medium rounded-full bg-muted text-gray-800 dark:bg-input/30 dark:text-foreground">
              Draft
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-lg text-red-700 dark:text-destructive text-sm">
          {error}
        </div>
      )}

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground uppercase">Questions</p>
          <p className="text-2xl font-bold text-foreground mt-1">
            {assessment.questions.length}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground uppercase">Total Points</p>
          <p className="text-2xl font-bold text-foreground mt-1">{totalPoints}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground uppercase">Attempts</p>
          <p className="text-2xl font-bold text-foreground mt-1">
            {assessment.attempts.length}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground uppercase">Time Limit</p>
          <p className="text-2xl font-bold text-foreground mt-1">
            {assessment.timeLimit ? `${assessment.timeLimit}m` : '∞'}
          </p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <button
          onClick={handlePublish}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition ${
            assessment.isPublished
              ? 'bg-info-bg text-primary hover:bg-blue-200 dark:bg-info-bg dark:text-blue-300'
              : 'bg-green-600 text-white hover:bg-green-700'
          }`}
        >
          {assessment.isPublished ? (
            <>
              <EyeOff className="w-4 h-4" /> Unpublish
            </>
          ) : (
            <>
              <Eye className="w-4 h-4" /> Publish
            </>
          )}
        </button>

        {assessment.mode === 'UPLOADED_PAPER' && (
          <Link
            href={`/admin/assessments/${id}/paper-marking`}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary border border-primary/40 bg-primary/5 rounded-lg hover:bg-primary/10 transition"
          >
            <GraduationCap className="w-4 h-4" /> Paper Marking Queue
          </Link>
        )}

        {assessment.mode === 'GOOGLE_FORM' && (
          <Link
            href={`/admin/assessments/${id}/google-forms`}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary border border-primary/40 bg-primary/5 rounded-lg hover:bg-primary/10 transition"
          >
            <ExternalLink className="w-4 h-4" /> Google Form Results
          </Link>
        )}

        <Link
          href={`/admin/assessments/${id}/grading`}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-foreground border border-control-border dark:border-border rounded-lg hover:bg-muted dark:hover:bg-muted transition"
        >
          <GraduationCap className="w-4 h-4" /> Grading
        </Link>

        <Link
          href={`/admin/assessments/${id}/analytics`}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-foreground border border-control-border dark:border-border rounded-lg hover:bg-muted dark:hover:bg-muted transition"
        >
          <BarChart3 className="w-4 h-4" /> Analytics
        </Link>

        <Button variant="ghost" className="ml-auto" onClick={() => setShowDeleteConfirm(true)}>
          <Trash2 className="w-4 h-4" /> Delete
        </Button>
      </div>

      {/* Tabs */}
      <div className="border-b border-border mb-6">
        <nav className="flex gap-6">
          {[
            { key: 'settings', label: 'Settings', icon: Settings },
            { key: 'questions', label: 'Questions', icon: Edit },
            { key: 'attempts', label: 'Attempts', icon: Eye },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key as never)}
              className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition ${
                tab === t.key
                  ? 'border-primary text-primary dark:text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground dark:hover:text-gray-300'
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Settings Tab */}
      {tab === 'settings' && (
        <div className="bg-card rounded-xl border border-border p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">
              Assessment Settings
            </h2>
            {!editing && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Edit className="w-4 h-4" /> Edit
              </Button>
            )}
          </div>

          {editing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Title
                </label>
                <Input className="w-full" type="text" value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })} />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Description
                </label>
                <Textarea className="w-full resize-none" value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} rows={3} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Time Limit (min)
                  </label>
                  <Input className="w-full" type="number" value={editData.timeLimit} onChange={(e) => setEditData({ ...editData, timeLimit: e.target.value })} min="1" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Max Attempts
                  </label>
                  <Input className="w-full" type="number" value={editData.attemptsMax} onChange={(e) => setEditData({ ...editData, attemptsMax: parseInt(e.target.value) || 1 })} min="1" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Show Answers
                  </label>
                  <select
                    value={editData.showAnswersAfter}
                    onChange={(e) => setEditData({ ...editData, showAnswersAfter: e.target.value as Assessment['showAnswersAfter'] })}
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
                  <Input className="w-full" type="datetime-local" value={editData.openAt} onChange={(e) => setEditData({ ...editData, openAt: e.target.value })} />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Available Until
                  </label>
                  <Input className="w-full" type="datetime-local" value={editData.closeAt} onChange={(e) => setEditData({ ...editData, closeAt: e.target.value })} />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="editShuffleQs"
                  checked={editData.shuffleQs}
                  onChange={(e) => setEditData({ ...editData, shuffleQs: e.target.checked })}
                  className="rounded border-control-border text-primary focus:ring-ring"
                />
                <label htmlFor="editShuffleQs" className="text-sm text-foreground">
                  Shuffle questions for each student
                </label>
              </div>

              <div className="max-w-sm">
                <label
                  htmlFor="editKeepBestScore"
                  className="block text-sm font-medium text-foreground mb-1"
                >
                  Scoring Policy (Multiple Attempts)
                </label>
                <select
                  id="editKeepBestScore"
                  value={editData.keepBestScore ? 'BEST' : 'LATEST'}
                  onChange={(e) => setEditData({ ...editData, keepBestScore: e.target.value === 'BEST' })}
                  className="w-full px-4 py-2 border border-control-border dark:border-border rounded-lg bg-white dark:bg-muted text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="BEST">Keep best score</option>
                  <option value="LATEST">Keep latest attempt</option>
                </select>
              </div>

              {assessment.mode === 'GOOGLE_FORM' && (
                <div className="space-y-4 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold text-foreground">Google Form Settings</h3>
                  <div>
                    <label htmlFor="editGfFormUrl" className="block text-sm font-medium text-foreground mb-1">
                      Student Link (Published Form URL)
                    </label>
                    <Input
                      id="editGfFormUrl"
                      className="w-full"
                      type="url"
                      value={editData.formUrl}
                      onChange={(e) => setEditData({ ...editData, formUrl: e.target.value })}
                      placeholder="https://docs.google.com/forms/d/e/.../viewform"
                    />
                    {editData.formUrl.trim() && !/\/forms\/d\/(e\/)?[a-zA-Z0-9_-]{10,}\/viewform/.test(editData.formUrl.trim()) ? (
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
                    <label htmlFor="editGfEditUrl" className="block text-sm font-medium text-foreground mb-1">
                      Edit Link (for automatic score sync)
                    </label>
                    <Input
                      id="editGfEditUrl"
                      className="w-full"
                      type="url"
                      value={editData.googleFormEditUrl}
                      onChange={(e) => setEditData({ ...editData, googleFormEditUrl: e.target.value })}
                      placeholder="https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/edit"
                    />
                    {editData.googleFormEditUrl.trim() && (/\/forms\/d\/e\//.test(editData.googleFormEditUrl.trim()) || /^1FAIpQL/i.test(editData.googleFormEditUrl.trim())) ? (
                      <p className="text-xs text-destructive mt-1">
                        This is a published responder link (<code>/d/e/...</code>). Paste the <strong>edit</strong> link (<code>/forms/d/&lt;ID&gt;/edit</code>) so Apps Script <code>FormApp.openById()</code> can open the form.
                      </p>
                    ) : editData.googleFormEditUrl.trim() && !/\/forms\/d\/[a-zA-Z0-9_-]{10,}(?:\/|$|\?)/.test(editData.googleFormEditUrl.trim()) && !/^[a-zA-Z0-9_-]{15,}$/.test(editData.googleFormEditUrl.trim()) ? (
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
                    <label htmlFor="editGfPrefillUrl" className="block text-sm font-medium text-foreground mb-1">
                      Prefill Link or Entry ID (links responses to students)
                    </label>
                    <Input
                      id="editGfPrefillUrl"
                      className="w-full"
                      type="text"
                      value={editData.googleFormPrefillUrl}
                      onChange={(e) => setEditData({ ...editData, googleFormPrefillUrl: e.target.value })}
                      placeholder="entry.123456789 or full prefilled URL"
                    />
                    {editData.googleFormPrefillUrl.trim() && !/(?:^|[?&])entry\.\d+(?:=|$)/.test(editData.googleFormPrefillUrl.trim()) ? (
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
                      <label htmlFor="editGfEmbedUrl" className="block text-sm font-medium text-foreground mb-1">
                        Embed URL (optional)
                      </label>
                      <Input
                        id="editGfEmbedUrl"
                        className="w-full"
                        type="url"
                        value={editData.embedUrl}
                        onChange={(e) => setEditData({ ...editData, embedUrl: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="editGfMaxGrade" className="block text-sm font-medium text-foreground mb-1">
                        Total Marks
                      </label>
                      <Input
                        id="editGfMaxGrade"
                        className="w-full"
                        type="number"
                        min="1"
                        value={editData.maxGrade}
                        onChange={(e) => setEditData({ ...editData, maxGrade: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" /> Save Changes
                    </>
                  )}
                </button>
                <Button variant="ghost" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Title', value: assessment.title },
                { label: 'Type', value: assessment.type.replace(/_/g, ' ') },
                { label: 'Mode', value: assessment.mode === 'NATIVE' ? 'Native Builder' : 'External Form' },
                { label: 'Status', value: assessment.liveStatus },
                { label: 'Time Limit', value: assessment.timeLimit ? `${assessment.timeLimit} min` : 'No limit' },
                { label: 'Max Attempts', value: assessment.attemptsMax },
                { label: 'Scoring Policy', value: assessment.keepBestScore ? 'Keep best score' : 'Keep latest attempt' },
                { label: 'Shuffle', value: assessment.shuffleQs ? 'Yes' : 'No' },
                { label: 'Show Answers', value: assessment.showAnswersAfter.replace(/_/g, ' ') },
                { label: 'Open At', value: assessment.openAt ? formatDateTime(assessment.openAt) : 'Immediately' },
                { label: 'Close At', value: assessment.closeAt ? formatDateTime(assessment.closeAt) : 'No deadline' },
              ].map(({ label, value }) => (
                <div key={label} className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                  <dt className="text-xs font-medium text-muted-foreground uppercase">
                    {label}
                  </dt>
                  <dd className="text-foreground mt-1">{value}</dd>
                </div>
              ))}
              {assessment.description && (
                <div className="md:col-span-2 p-4 bg-muted dark:bg-muted/50 rounded-lg">
                  <dt className="text-xs font-medium text-muted-foreground uppercase">
                    Description
                  </dt>
                  <dd className="text-foreground mt-1 whitespace-pre-wrap">
                    {assessment.description}
                  </dd>
                </div>
              )}
              {assessment.mode === 'GOOGLE_FORM' && (
                <>
                  <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                    <dt className="text-xs font-medium text-muted-foreground uppercase">
                      Google Form ID
                    </dt>
                    <dd className="text-foreground mt-1 font-mono text-sm break-all">
                      {assessment.googleFormId || 'Not detected yet'}
                    </dd>
                  </div>
                  <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                    <dt className="text-xs font-medium text-muted-foreground uppercase">
                      Prefill Entry ID
                    </dt>
                    <dd className="text-foreground mt-1 font-mono text-sm">
                      {assessment.googleFormPrefillEntryId || 'Not configured'}
                    </dd>
                  </div>
                  <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                    <dt className="text-xs font-medium text-muted-foreground uppercase">
                      Total Marks
                    </dt>
                    <dd className="text-foreground mt-1">{assessment.maxGrade}</dd>
                  </div>
                  <div className="p-4 bg-muted dark:bg-muted/50 rounded-lg">
                    <dt className="text-xs font-medium text-muted-foreground uppercase">
                      Last Synced
                    </dt>
                    <dd className="text-foreground mt-1">
                      {assessment.googleFormLastSyncedAt
                        ? formatDateTime(assessment.googleFormLastSyncedAt)
                        : 'Never synced yet'}
                    </dd>
                  </div>
                  {assessment.formUrl && (
                    <div className="md:col-span-2 p-4 bg-muted dark:bg-muted/50 rounded-lg">
                      <dt className="text-xs font-medium text-muted-foreground uppercase">
                        Student Form Link
                      </dt>
                      <dd className="text-foreground mt-1">
                        <a
                          href={assessment.formUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center gap-1 break-all"
                        >
                          {assessment.formUrl}
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                      </dd>
                    </div>
                  )}
                </>
              )}
              {assessment.mode === 'UPLOADED_PAPER' && (
                <div className="md:col-span-2 p-4 bg-muted dark:bg-muted/50 rounded-lg space-y-3">
                  <dt className="text-xs font-medium text-muted-foreground uppercase">
                    Private Question Paper (PDF / DOCX)
                  </dt>
                  <dd className="space-y-3">
                    <div className="text-sm text-foreground flex flex-wrap items-center gap-3">
                      <span>{assessment.paperFileName ? assessment.paperFileName : 'No question paper uploaded yet.'}</span>
                      {assessment.paperFileName && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(`/api/assessments/${id}/paper/download`);
                            const data = (await res.json()) as { url?: string; error?: string };
                            if (res.ok && data.url) {
                              window.open(data.url, '_blank', 'noopener,noreferrer');
                            } else {
                              setError(data.error || 'Failed to download question paper');
                            }
                          }}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Download Paper
                        </button>
                      )}
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setError(null);
                        const fd = new FormData();
                        fd.append('file', file);
                        const res = await fetch(`/api/admin/assessments/${id}/paper`, {
                          method: 'POST',
                          body: fd,
                        });
                        const data = (await res.json()) as { error?: string };
                        if (!res.ok) {
                          setError(data.error || 'Failed to upload question paper');
                        } else {
                          fetchAssessment();
                        }
                      }}
                      className="block w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary file:text-white hover:file:bg-primary-hover"
                    />
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}

      {/* Questions Tab */}
      {tab === 'questions' && (
        <div className="bg-card rounded-xl border border-border p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">
              Questions ({assessment.questions.length})
            </h2>
            {assessment.mode === 'NATIVE' && (
              <Button variant="default" onClick={() => setShowAddDialog(true)}>
                <Plus className="w-4 h-4" /> Add Question
              </Button>
            )}
          </div>

          {assessment.questions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="mb-2">No questions added yet.</p>
              {assessment.mode === 'NATIVE' && (
                <Button variant="link" onClick={() => setShowAddDialog(true)}>
                  Add questions from the bank
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {assessment.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border"
                >
                  <span className="text-sm font-medium text-muted-foreground dark:text-muted-foreground w-8 text-center">
                    {idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleMoveQuestion(q.id, 'up')}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-muted text-muted-foreground disabled:opacity-30 transition"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMoveQuestion(q.id, 'down')}
                      disabled={idx === assessment.questions.length - 1}
                      className="p-1 rounded hover:bg-muted text-muted-foreground disabled:opacity-30 transition"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                      typeColors[q.type] || typeColors.ESSAY
                    }`}
                  >
                    {q.type.replace(/_/g, ' ')}
                  </span>
                  <p className="flex-1 text-sm text-foreground truncate">
                    {q.prompt}
                  </p>
                  <span className="text-xs text-muted-foreground">{q.points} pts</span>
                  <button
                    onClick={() => setPendingRemoveQuestionId(q.id)}
                    className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 text-muted-foreground hover:text-destructive dark:hover:text-red-400 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Attempts Tab */}
      {tab === 'attempts' && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Recent Attempts
          </h2>

          {assessment.attempts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No attempts yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Student
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Score
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Percentage
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                      Submitted
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {assessment.attempts.map((attempt) => (
                    <tr key={attempt.id} className="hover:bg-muted">
                      <td className="px-4 py-3 text-sm text-foreground">
                        {attempt.user?.firstName || 'Unknown'} ({attempt.user?.email || '—'})
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">
                        {attempt.score !== null && attempt.score !== undefined
                          ? `${attempt.score}/${attempt.totalPoints}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">
                        {attempt.percentage !== null && attempt.percentage !== undefined
                          ? `${attempt.percentage}%`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {attempt.submittedAt
                          ? formatDateTime(attempt.submittedAt)
                          : 'In progress'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Question Dialog */}
      {showAddDialog && (
        <Dialog open onOpenChange={(open) => { if (!open) { setShowAddDialog(false); } }} ariaLabel="Add question from bank" size="sm" className="max-w-prose max-h-[80vh] flex-col">
          
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">
                Add Question from Bank
              </h3>
              
            </div>

            <div className="p-4">
              <SearchInput
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search questions"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredBankQuestions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No questions found.{' '}
                  <Link href="/admin/questions/new" className="text-primary hover:underline">
                    Create one
                  </Link>
                  .
                </div>
              ) : (
                filteredBankQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-blue-300 dark:hover:border-blue-700 transition"
                  >
                    <span
                      className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                        typeColors[q.type] || typeColors.ESSAY
                      }`}
                    >
                      {q.type.replace(/_/g, ' ')}
                    </span>
                    <p className="flex-1 text-sm text-foreground truncate">
                      {q.prompt}
                    </p>
                    <span className="text-xs text-muted-foreground">{q.points} pts</span>
                    <button
                      onClick={() => handleAddQuestion(q.id)}
                      className="p-1.5 rounded-md hover:bg-primary-light dark:hover:bg-blue-900/30 text-primary dark:text-primary transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          
        </Dialog>
      )}

      <ConfirmModal
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete assessment?"
        description="Are you sure you want to delete this assessment? This cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
      <ConfirmModal
        open={pendingRemoveQuestionId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemoveQuestionId(null);
        }}
        title="Remove question?"
        description="Remove this question from the assessment?"
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={() => {
          if (pendingRemoveQuestionId) handleRemoveQuestion(pendingRemoveQuestionId);
        }}
      />
    </div>
  );
}
