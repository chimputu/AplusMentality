'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { X, Loader2, AlertCircle } from 'lucide-react';
import {
  createCourseAction,
  createAnnouncementAction,
  addVideoUrlAction,
} from '@/lib/dashboard/actions';
import type { DashboardData } from '@/lib/dashboard/get-dashboard-data';

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';
const labelCls = 'block text-xs font-semibold tracking-wide text-slate-600 uppercase';

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" />
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function SubmitButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {label}
    </button>
  );
}

// ── Create course ──────────────────────────────────────────────────────────
export function CreateCourseModal({
  programmes,
  programmesHref,
  onClose,
}: {
  programmes: DashboardData['programmes'];
  programmesHref: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [form, setForm] = useState({
    title: '',
    code: '',
    programmeId: programmes[0]?.id ?? '',
    year: '1',
    period: '',
    category: '',
    level: '',
    description: '',
    thumbnail: '',
    status: 'published' as 'published' | 'draft',
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createCourseAction({ ...form, year: Number(form.year) });
    setPending(false);
    if (res.ok) {
      toast.success(res.message);
      onClose();
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <ModalShell title="Create Course" subtitle="Added instantly to your course catalog." onClose={onClose}>
      {programmes.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            No programmes exist in your institution yet. Courses must belong to a programme —{' '}
            <Link href={programmesHref} className="font-semibold underline" onClick={onClose}>
              create or open a programme first
            </Link>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cc-title" className={labelCls}>Course title *</label>
              <input id="cc-title" required value={form.title} onChange={set('title')} placeholder="e.g. Introduction to Programming" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-code" className={labelCls}>Course code *</label>
              <input id="cc-code" required value={form.code} onChange={set('code')} placeholder="e.g. CS101" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-status" className={labelCls}>Status</label>
              <select id="cc-status" value={form.status} onChange={set('status')} className={inputCls}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cc-programme" className={labelCls}>Programme *</label>
              <select id="cc-programme" required value={form.programmeId} onChange={set('programmeId')} className={inputCls}>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.code ? ` (${p.code})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-year" className={labelCls}>Year *</label>
              <select id="cc-year" value={form.year} onChange={set('year')} className={inputCls}>
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-period" className={labelCls}>Period</label>
              <select id="cc-period" value={form.period} onChange={set('period')} className={inputCls}>
                <option value="">Yearly / none</option>
                <option value="1">Period 1</option>
                <option value="2">Period 2</option>
                <option value="3">Period 3</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-category" className={labelCls}>Department / category</label>
              <input id="cc-category" value={form.category} onChange={set('category')} placeholder="e.g. Computer Science" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cc-level" className={labelCls}>Level</label>
              <input id="cc-level" value={form.level} onChange={set('level')} placeholder="e.g. Undergraduate" className={inputCls} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cc-thumb" className={labelCls}>Cover image URL (optional)</label>
              <input id="cc-thumb" value={form.thumbnail} onChange={set('thumbnail')} placeholder="https://…" inputMode="url" className={inputCls} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cc-desc" className={labelCls}>Description</label>
              <textarea id="cc-desc" value={form.description} onChange={set('description')} rows={3} placeholder="What students will learn in this course…" className={inputCls} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              Cancel
            </button>
            <SubmitButton pending={pending} label="Create course" />
          </div>
        </form>
      )}
    </ModalShell>
  );
}

// ── Add video ──────────────────────────────────────────────────────────────
// URL videos (YouTube/external) use a server action; file uploads post to the
// existing Cloudinary-backed POST /api/videos route.
export function AddVideoModal({
  courses,
  onClose,
}: {
  courses: DashboardData['videoCourseOptions'];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<'youtube' | 'external' | 'file'>('youtube');
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const selected = courses.find((c) => c.id === courseId);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setPending(true);
    try {
      if (mode === 'file') {
        if (!file) {
          toast.error('Choose a video file to upload.');
          return;
        }
        const fd = new FormData();
        fd.set('title', title);
        fd.set('description', description);
        fd.set('source', 'upload');
        fd.set('file', file);
        fd.set('courseMode', 'existing');
        fd.set('courseId', selected.id);
        fd.set('programmeId', selected.programmeId);
        const res = await fetch('/api/videos', { method: 'POST', body: fd });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Upload failed.');
        toast.success('Video uploaded to the course.');
      } else {
        const res = await addVideoUrlAction({
          title,
          description,
          courseId: selected.id,
          url,
          durationSeconds: durationMinutes ? Math.round(Number(durationMinutes) * 60) : 0,
        });
        if (!res.ok) throw new Error(res.error);
        toast.success(res.message);
      }
      onClose();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the video.');
    } finally {
      setPending(false);
    }
  }

  return (
    <ModalShell title="Add Video" subtitle="Attach a lesson video to an existing course." onClose={onClose}>
      {courses.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>No courses with a programme are available to you yet. Create a course first, then add videos to it.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="av-course" className={labelCls}>Course *</label>
            <select id="av-course" required value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="av-title" className={labelCls}>Video title *</label>
            <input id="av-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lecture 1: Introduction" className={inputCls} />
          </div>
          <div className="space-y-1.5">
            <span className={labelCls}>Source</span>
            <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Video source">
              {(['youtube', 'external', 'file'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={`rounded-lg border px-2 py-2 text-sm font-semibold capitalize transition ${
                    mode === m ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m === 'file' ? 'File upload' : m === 'external' ? 'External URL' : 'YouTube'}
                </button>
              ))}
            </div>
          </div>
          {mode === 'file' ? (
            <div className="space-y-1.5">
              <label htmlFor="av-file" className={labelCls}>Video file *</label>
              <input
                id="av-file"
                type="file"
                accept="video/mp4,video/webm,video/ogg,video/quicktime"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-700"
              />
              <p className="text-xs text-slate-400">MP4, WebM, OGG or MOV, up to 50MB.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="av-url" className={labelCls}>{mode === 'youtube' ? 'YouTube URL *' : 'Video URL *'}</label>
                <input id="av-url" required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" className={inputCls} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="av-duration" className={labelCls}>Duration in minutes (optional)</label>
                <input id="av-duration" type="number" min="0" step="1" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} placeholder="45" className={inputCls} />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <label htmlFor="av-desc" className={labelCls}>Description</label>
            <textarea id="av-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What this video covers…" className={inputCls} />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              Cancel
            </button>
            <SubmitButton pending={pending} label="Add video" />
          </div>
        </form>
      )}
    </ModalShell>
  );
}

// ── Create announcement ────────────────────────────────────────────────────
export function CreateAnnouncementModal({
  isPlatformAdmin,
  institutionName,
  institutions,
  onClose,
}: {
  isPlatformAdmin: boolean;
  institutionName: string | null;
  institutions: DashboardData['institutions'];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [institutionId, setInstitutionId] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createAnnouncementAction({ title, content, institutionId: isPlatformAdmin ? institutionId : '' });
    setPending(false);
    if (res.ok) {
      toast.success(res.message);
      onClose();
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <ModalShell title="New Announcement" subtitle="Publishes immediately to the dashboard announcements feed." onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="an-title" className={labelCls}>Title *</label>
          <input id="an-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 5 tutorials now available" className={inputCls} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="an-content" className={labelCls}>Message *</label>
          <textarea id="an-content" required value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder="Write the announcement…" className={inputCls} />
        </div>
        {isPlatformAdmin ? (
          <div className="space-y-1.5">
            <label htmlFor="an-audience" className={labelCls}>Audience</label>
            <select id="an-audience" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)} className={inputCls}>
              <option value="">All institutions (global)</option>
              {institutions.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.shortName || i.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Audience: <span className="font-semibold text-slate-900">{institutionName ?? 'Your institution'}</span> — university admins can only announce to their own institution.
          </p>
        )}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Cancel
          </button>
          <SubmitButton pending={pending} label="Publish announcement" />
        </div>
      </form>
    </ModalShell>
  );
}
