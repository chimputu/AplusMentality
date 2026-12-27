'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Trash2, CalendarClock, ArrowUpCircle, BookMarked } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface CourseOption {
  id: string;
  code: string;
  title: string;
  year: number | null;
  period: string | null;
}

interface StudentOption {
  clerkId: string;
  name: string;
  email: string;
  year: number | null;
  period: string | null;
}

interface AssessmentOption {
  id: string;
  title: string;
  courseCode: string;
}

interface CarriedEnrollmentRow {
  id: string;
  courseCode: string;
  courseTitle: string;
  studentName: string;
  studentEmail: string;
  notes: string | null;
}

interface RetakeWindowRow {
  id: string;
  title: string;
  openAt: string;
  closeAt: string;
  extraAttempts: number;
  appliesToCarried: boolean;
  studentIds: string[];
  reason: string | null;
}

interface PromotionPreview {
  studentCount: number;
  skipped: string[];
  targetYear: number;
  targetPeriod: string | null;
  students: Array<{
    clerkId: string;
    name: string;
    fromYear: number | null;
    fromPeriod: string | null;
    newCoursesCount: number;
    carriedCourses: Array<{ id: string; code: string; title: string }>;
  }>;
}

interface Props {
  courses: CourseOption[];
  students: StudentOption[];
  assessments: AssessmentOption[];
  carriedEnrollments: CarriedEnrollmentRow[];
}

export function EnrollmentManagementClient({
  courses,
  students,
  assessments,
  carriedEnrollments,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<'carried' | 'promote' | 'retakes'>('carried');

  // ── Carried courses state ──
  const [carriedCourseId, setCarriedCourseId] = useState(courses[0]?.id ?? '');
  const [selectedCarriedStudents, setSelectedCarriedStudents] = useState<string[]>([]);
  const [carriedNotes, setCarriedNotes] = useState('');
  const [busyCarried, setBusyCarried] = useState(false);

  // ── Bulk promotion state ──
  const [promoStudents, setPromoStudents] = useState<string[]>([]);
  const [targetYear, setTargetYear] = useState(2);
  const [targetPeriod, setTargetPeriod] = useState('');
  const [promoCarriedByStudent, setPromoCarriedByStudent] = useState<Record<string, string[]>>({});
  const [promoNotes, setPromoNotes] = useState('');
  const [preview, setPreview] = useState<PromotionPreview | null>(null);
  const [busyPromo, setBusyPromo] = useState(false);

  // ── Retake windows state ──
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessments[0]?.id ?? '');
  const [windows, setWindows] = useState<RetakeWindowRow[]>([]);
  const [loadingWindows, setLoadingWindows] = useState(false);
  const [winTitle, setWinTitle] = useState('Supplementary Retake Window');
  const [winOpenAt, setWinOpenAt] = useState('');
  const [winCloseAt, setWinCloseAt] = useState('');
  const [winExtraAttempts, setWinExtraAttempts] = useState(1);
  const [winAppliesCarried, setWinAppliesCarried] = useState(true);
  const [winStudentIds, setWinStudentIds] = useState('');
  const [winReason, setWinReason] = useState('');
  const [busyWin, setBusyWin] = useState(false);

  const toggleId = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const enrollCarried = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!carriedCourseId || selectedCarriedStudents.length === 0) {
      toast.error('Select a course and at least one student');
      return;
    }
    setBusyCarried(true);
    try {
      const res = await fetch('/api/admin/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: carriedCourseId,
          userIds: selectedCarriedStudents,
          status: 'CARRIED',
          notes: carriedNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to enrol carried students');
      toast.success(`Enrolled ${data.enrolledCount} student(s) as CARRIED`);
      setSelectedCarriedStudents([]);
      setCarriedNotes('');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusyCarried(false);
    }
  };

  const removeEnrollment = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/enrollments?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove enrollment');
      toast.success('Enrollment removed');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  };

  const togglePromoStudent = (clerkId: string) => {
    setPreview(null);
    setPromoStudents((prev) => {
      if (prev.includes(clerkId)) {
        setPromoCarriedByStudent((map) => {
          const next = { ...map };
          delete next[clerkId];
          return next;
        });
        return prev.filter((id) => id !== clerkId);
      }
      return [...prev, clerkId];
    });
  };

  const toggleStudentCarried = (clerkId: string, courseId: string) => {
    setPreview(null);
    setPromoCarriedByStudent((prev) => {
      const current = prev[clerkId] ?? [];
      const nextList = current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId];
      if (nextList.length === 0) {
        const next = { ...prev };
        delete next[clerkId];
        return next;
      }
      return { ...prev, [clerkId]: nextList };
    });
  };

  const runPromotion = async (dryRun: boolean) => {
    if (promoStudents.length === 0) {
      toast.error('Select at least one student to promote');
      return;
    }
    setBusyPromo(true);
    try {
      const carriedCoursesByStudent: Record<string, string[]> = {};
      for (const clerkId of promoStudents) {
        const list = promoCarriedByStudent[clerkId];
        if (list && list.length > 0) {
          carriedCoursesByStudent[clerkId] = list;
        }
      }

      const res = await fetch('/api/admin/students/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIds: promoStudents,
          targetYear,
          targetPeriod: targetPeriod.trim() || null,
          carriedCoursesByStudent,
          dryRun,
          notes: promoNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Promotion failed');

      if (dryRun) {
        setPreview(data);
        toast.info(`Preview ready for ${data.studentCount} student(s)`);
      } else {
        toast.success(
          `Promoted ${data.promotedCount} student(s); auto-enrolled ${data.autoEnrolledTotal} course slot(s).`,
        );
        setPreview(null);
        setPromoStudents([]);
        setPromoCarriedByStudent({});
        setPromoNotes('');
        router.refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Promotion failed');
    } finally {
      setBusyPromo(false);
    }
  };

  const loadWindows = async (assessmentId: string) => {
    setSelectedAssessmentId(assessmentId);
    if (!assessmentId) {
      setWindows([]);
      return;
    }
    setLoadingWindows(true);
    try {
      const res = await fetch(`/api/admin/assessments/${encodeURIComponent(assessmentId)}/retake-windows`);
      if (!res.ok) throw new Error('Failed to load retake windows');
      const data = await res.json();
      setWindows(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load retake windows');
    } finally {
      setLoadingWindows(false);
    }
  };

  const createWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssessmentId || !winOpenAt || !winCloseAt) {
      toast.error('Select an assessment, open date, and close date');
      return;
    }
    setBusyWin(true);
    try {
      const parsedIds = winStudentIds
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(
        `/api/admin/assessments/${encodeURIComponent(selectedAssessmentId)}/retake-windows`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: winTitle.trim() || 'Retake window',
            openAt: new Date(winOpenAt).toISOString(),
            closeAt: new Date(winCloseAt).toISOString(),
            extraAttempts: winExtraAttempts,
            appliesToCarried: winAppliesCarried,
            studentIds: parsedIds,
            reason: winReason.trim() || null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to create retake window');
      toast.success('Retake window opened');
      setWinReason('');
      setWinStudentIds('');
      await loadWindows(selectedAssessmentId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusyWin(false);
    }
  };

  const deleteWindow = async (windowId: string) => {
    if (!selectedAssessmentId) return;
    try {
      const res = await fetch(
        `/api/admin/assessments/${encodeURIComponent(selectedAssessmentId)}/retake-windows?windowId=${encodeURIComponent(windowId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) throw new Error('Failed to delete retake window');
      toast.success('Retake window removed');
      await loadWindows(selectedAssessmentId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setTab('carried')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === 'carried' ? 'bg-primary text-white' : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <BookMarked className="h-4 w-4" aria-hidden="true" />
          Carried Courses
        </button>
        <button
          type="button"
          onClick={() => setTab('promote')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === 'promote' ? 'bg-primary text-white' : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
          Bulk Promotion
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('retakes');
            if (selectedAssessmentId && windows.length === 0) {
              void loadWindows(selectedAssessmentId);
            }
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === 'retakes' ? 'bg-primary text-white' : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Retake Windows
        </button>
      </div>

      {tab === 'carried' && (
        <div className="space-y-6">
          <form onSubmit={enrollCarried} className="rounded-xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-foreground">Enrol Students in a Carried Course</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Course</label>
              <select
                value={carriedCourseId}
                onChange={(e) => setCarriedCourseId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title} (Y{c.year ?? '?'}{c.period ? ` / ${c.period}` : ''})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Select students ({selectedCarriedStudents.length} selected)
              </label>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {students.map((s) => (
                  <label key={s.clerkId} className="flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                    <input
                      type="checkbox"
                      checked={selectedCarriedStudents.includes(s.clerkId)}
                      onChange={() => toggleId(selectedCarriedStudents, s.clerkId, setSelectedCarriedStudents)}
                    />
                    <span className="font-medium text-foreground">{s.name}</span>
                    <span className="text-xs text-muted-foreground">{s.email}</span>
                  </label>
                ))}
              </div>
            </div>
            <Textarea
              value={carriedNotes}
              onChange={(e) => setCarriedNotes(e.target.value)}
              placeholder="Optional note (e.g. Failed Semester 1 2025)"
              rows={2}
            />
            <Button type="submit" disabled={busyCarried}>
              {busyCarried ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Enrol as CARRIED'}
            </Button>
          </form>

          <div className="rounded-xl border border-border bg-card divide-y divide-border">
            <div className="px-5 py-3">
              <h3 className="text-sm font-semibold text-foreground">
                Current Carried Enrollments ({carriedEnrollments.length})
              </h3>
            </div>
            {carriedEnrollments.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">No carried enrollments yet.</p>
            ) : (
              carriedEnrollments.map((row) => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {row.studentName} <span className="text-muted-foreground">({row.studentEmail})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.courseCode} — {row.courseTitle}
                      {row.notes ? ` · ${row.notes}` : ''}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => removeEnrollment(row.id)}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'promote' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-foreground">Bulk Promote Students (Year / Semester)</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Target Year</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={targetYear}
                  onChange={(e) => {
                    setPreview(null);
                    setTargetYear(parseInt(e.target.value, 10) || 1);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Target Period / Semester (optional)</label>
                <Input
                  type="text"
                  value={targetPeriod}
                  onChange={(e) => {
                    setPreview(null);
                    setTargetPeriod(e.target.value);
                  }}
                  placeholder="e.g. 1 or 2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Students to promote ({promoStudents.length} selected)
              </label>
              <div className="max-h-96 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {students.map((s) => {
                  const isSelected = promoStudents.includes(s.clerkId);
                  const studentCarried = promoCarriedByStudent[s.clerkId] ?? [];
                  return (
                    <div key={s.clerkId} className="px-3 py-2.5 space-y-2">
                      <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePromoStudent(s.clerkId)}
                        />
                        <span className="font-medium text-foreground">{s.name}</span>
                        <span className="text-xs text-muted-foreground">
                          (Y{s.year ?? '?'}{s.period ? ` / ${s.period}` : ''})
                        </span>
                        {isSelected && studentCarried.length > 0 && (
                          <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            {studentCarried.length} carried
                          </span>
                        )}
                      </label>
                      {isSelected && (
                        <div className="ml-6 rounded-md border border-border/70 bg-muted/30 p-2.5 space-y-1.5">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Failed courses to mark CARRIED for {s.name} (optional):
                          </p>
                          <div className="max-h-32 overflow-y-auto grid grid-cols-1 gap-1 sm:grid-cols-2">
                            {courses.map((c) => (
                              <label
                                key={`${s.clerkId}-${c.id}`}
                                className="flex items-center gap-2 text-xs cursor-pointer hover:text-foreground text-muted-foreground"
                              >
                                <input
                                  type="checkbox"
                                  checked={studentCarried.includes(c.id)}
                                  onChange={() => toggleStudentCarried(s.clerkId, c.id)}
                                />
                                <span className="font-medium text-foreground">{c.code}</span>
                                <span className="truncate">{c.title}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <Textarea
              value={promoNotes}
              onChange={(e) => setPromoNotes(e.target.value)}
              placeholder="Audit note (optional)"
              rows={2}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busyPromo} onClick={() => runPromotion(true)}>
                Preview Promotion
              </Button>
              <Button type="button" disabled={busyPromo || !preview} onClick={() => runPromotion(false)}>
                {busyPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm & Promote'}
              </Button>
            </div>
          </div>

          {preview && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                Preview: {preview.studentCount} student(s) → Year {preview.targetYear}
                {preview.targetPeriod ? ` / ${preview.targetPeriod}` : ''}
              </h3>
              <ul className="space-y-1.5 text-xs text-foreground">
                {preview.students.map((s) => (
                  <li key={s.clerkId} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span>
                      <span className="font-medium">{s.name}</span>: Y{s.fromYear ?? '?'} → Y{preview.targetYear} ({s.newCoursesCount} new course(s))
                    </span>
                    {s.carriedCourses.length > 0 ? (
                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                        · CARRIED: {s.carriedCourses.map((c) => c.code).join(', ')}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">· No carried courses</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'retakes' && (
        <div className="space-y-6">
          <form onSubmit={createWindow} className="rounded-xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-foreground">Open Group Retake Window</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Assessment</label>
              <select
                value={selectedAssessmentId}
                onChange={(e) => void loadWindows(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.courseCode} — {a.title}
                  </option>
                ))}
              </select>
            </div>
            <Input
              type="text"
              value={winTitle}
              onChange={(e) => setWinTitle(e.target.value)}
              placeholder="Window title"
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Open At</label>
                <Input type="datetime-local" value={winOpenAt} onChange={(e) => setWinOpenAt(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Close At</label>
                <Input type="datetime-local" value={winCloseAt} onChange={(e) => setWinCloseAt(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Extra Attempts</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={winExtraAttempts}
                  onChange={(e) => setWinExtraAttempts(parseInt(e.target.value, 10) || 1)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={winAppliesCarried}
                onChange={(e) => setWinAppliesCarried(e.target.checked)}
              />
              Applies to all students with a CARRIED enrolment in this course
            </label>
            <Input
              type="text"
              value={winStudentIds}
              onChange={(e) => setWinStudentIds(e.target.value)}
              placeholder="Specific student Clerk IDs (comma-separated, optional)"
            />
            <Textarea
              value={winReason}
              onChange={(e) => setWinReason(e.target.value)}
              placeholder="Reason (optional)"
              rows={2}
            />
            <Button type="submit" disabled={busyWin}>
              {busyWin ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Open Retake Window'}
            </Button>
          </form>

          <div className="rounded-xl border border-border bg-card divide-y divide-border">
            <div className="px-5 py-3">
              <h3 className="text-sm font-semibold text-foreground">Existing Retake Windows</h3>
            </div>
            {loadingWindows ? (
              <p className="p-5 text-sm text-muted-foreground">Loading…</p>
            ) : windows.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">No retake windows for this assessment.</p>
            ) : (
              windows.map((w) => (
                <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{w.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(w.openAt).toLocaleString()} → {new Date(w.closeAt).toLocaleString()} · +{w.extraAttempts} attempt(s)
                      {w.appliesToCarried ? ' · All CARRIED' : ''}
                      {w.studentIds.length > 0 ? ` · ${w.studentIds.length} named student(s)` : ''}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => deleteWindow(w.id)}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
