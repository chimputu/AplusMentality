'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  createCourseAction,
  createAnnouncementAction,
  addVideoUrlAction,
} from '@/lib/dashboard/actions';
import type { DashboardData } from '@/lib/dashboard/get-dashboard-data';

const inputCls =
  'w-full rounded-control border border-control-border bg-input px-3 py-2 text-sm text-foreground shadow-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
const labelCls = 'block text-caption font-semibold uppercase tracking-wide text-muted-foreground';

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
      <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div className="relative max-h-[92dvh] w-full max-w-narrow overflow-y-auto rounded-t-panel border border-border bg-card shadow-popover sm:rounded-panel">
        <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-border bg-card px-5 py-4">
          <div>
            <h2 className="text-h3 font-bold text-foreground">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground sm:h-9 sm:w-9"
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
    <Button type="submit" loading={pending} disabled={pending}>
      {label}
    </Button>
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
        <Alert variant="warning">
          <AlertCircle aria-hidden="true" />
          <AlertDescription><p>
            No programmes exist in your institution yet. Courses must belong to a programme —{' '}
            <Link href={programmesHref} className="font-semibold underline" onClick={onClose}>
              create or open a programme first
            </Link>
            .
          </p></AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cc-title" className={labelCls}>Course title *</Label>
              <Input id="cc-title" required value={form.title} onChange={set('title')} placeholder="e.g. Introduction to Programming" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-code" className={labelCls}>Course code *</Label>
              <Input id="cc-code" required value={form.code} onChange={set('code')} placeholder="e.g. CS101" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-status" className={labelCls}>Status</Label>
              <select id="cc-status" value={form.status} onChange={set('status')} className={inputCls}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cc-programme" className={labelCls}>Programme *</Label>
              <select id="cc-programme" required value={form.programmeId} onChange={set('programmeId')} className={inputCls}>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.shortName && p.shortName.trim().toLowerCase() !== p.name.trim().toLowerCase()
                      ? ` (${p.shortName})`
                      : ''}
                    {p.code ? ` — Code: ${p.code}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-year" className={labelCls}>Year *</Label>
              <select id="cc-year" value={form.year} onChange={set('year')} className={inputCls}>
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-period" className={labelCls}>Period</Label>
              <select id="cc-period" value={form.period} onChange={set('period')} className={inputCls}>
                <option value="">Yearly / none</option>
                <option value="1">Period 1</option>
                <option value="2">Period 2</option>
                <option value="3">Period 3</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-category" className={labelCls}>Department / category</Label>
              <Input id="cc-category" value={form.category} onChange={set('category')} placeholder="e.g. Computer Science" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-level" className={labelCls}>Level</Label>
              <Input id="cc-level" value={form.level} onChange={set('level')} placeholder="e.g. Undergraduate" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cc-thumb" className={labelCls}>Cover image URL (optional)</Label>
              <Input id="cc-thumb" value={form.thumbnail} onChange={set('thumbnail')} placeholder="https://…" inputMode="url" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cc-desc" className={labelCls}>Description</Label>
              <Textarea id="cc-desc" value={form.description} onChange={set('description')} rows={3} placeholder="What students will learn in this course…" />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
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
        <Alert variant="warning">
          <AlertCircle aria-hidden="true" />
          <AlertDescription><p>No courses with a programme are available to you yet. Create a course first, then add videos to it.</p></AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="av-course" className={labelCls}>Course *</Label>
            <select id="av-course" required value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="av-title" className={labelCls}>Video title *</Label>
            <Input id="av-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lecture 1: Introduction" />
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
                  className={`rounded-control border px-2 py-2 text-sm font-semibold capitalize transition ${
                    mode === m ? 'border-primary bg-primary-light text-primary' : 'border-control-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {m === 'file' ? 'File upload' : m === 'external' ? 'External URL' : 'YouTube'}
                </button>
              ))}
            </div>
          </div>
          {mode === 'file' ? (
            <div className="space-y-1.5">
              <Label htmlFor="av-file" className={labelCls}>Video file *</Label>
              <input
                id="av-file"
                type="file"
                accept="video/mp4,video/webm,video/ogg,video/quicktime"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm text-muted-foreground file:mr-3 file:rounded-control file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-primary-hover"
              />
              <p className="text-xs text-muted-foreground">MP4, WebM, OGG or MOV, up to 50MB.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="av-url" className={labelCls}>{mode === 'youtube' ? 'YouTube URL *' : 'Video URL *'}</Label>
                <Input id="av-url" required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="av-duration" className={labelCls}>Duration in minutes (optional)</Label>
                <Input id="av-duration" type="number" min="0" step="1" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} placeholder="45" />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="av-desc" className={labelCls}>Description</Label>
            <Textarea id="av-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What this video covers…" />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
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
          <Label htmlFor="an-title" className={labelCls}>Title *</Label>
          <Input id="an-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 5 tutorials now available" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="an-content" className={labelCls}>Message *</Label>
          <Textarea id="an-content" required value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder="Write the announcement…" />
        </div>
        {isPlatformAdmin ? (
          <div className="space-y-1.5">
            <Label htmlFor="an-audience" className={labelCls}>Audience</Label>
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
          <p className="rounded-control bg-muted px-3 py-2 text-sm text-muted-foreground">
            Audience: <span className="font-semibold text-foreground">{institutionName ?? 'Your institution'}</span> — university admins can only announce to their own institution.
          </p>
        )}
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton pending={pending} label="Publish announcement" />
        </div>
      </form>
    </ModalShell>
  );
}
