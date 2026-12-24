'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Download,
  Eye,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { SearchInput } from '@/components/ui/search-input';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { MaterialCoverDisplay } from '@/components/cover/material-cover-display';
import { MaterialCoverPicker } from '@/components/cover/material-cover-picker';
import { getInlineUrl } from '@/lib/cloudinary-url';
import FileViewer from '@/components/FileViewer';
import {
  CATEGORY_LABELS,
  PAST_PAPER_CATEGORIES,
  getCategoryMeta,
  isValidViewCategory,
  type PastPaperCategoryKey,
  type PastPaperViewCategory,
} from '@/lib/past-papers/categories';

export interface CourseOption {
  id: string;
  code: string;
  title: string;
  department?: string | null;
}

export interface PastPaperItem {
  id: string;
  title: string;
  description: string | null;
  courseCode: string | null;
  courseId?: string | null;
  year: number | null;
  semester: string | null;
  category: string;
  fileUrl: string;
  fileType: string | null;
  thumbnailUrl?: string | null;
  source?: 'past_paper' | 'tutorial_sheet';
  course?: {
    id?: string;
    code: string;
    title: string;
    description?: string | null;
    programme?: { name: string } | null;
  } | null;
  creator?: {
    name: string | null;
  } | null;
  createdAt: string;
}

interface CourseGroup {
  key: string;
  courseId: string | null;
  code: string;
  title: string;
  description: string | null;
  department: string | null;
  papers: PastPaperItem[];
  counts: Record<string, number>;
  activeCategoryCount: number;
}

interface PastPapersBrowserProps {
  title?: string;
  initialPapers?: PastPaperItem[];
  fetchFromApi?: boolean;
  includeTutorials?: boolean;
  editable?: boolean;
  courseOptions?: CourseOption[];
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'];

function getCourseGroupKey(paper: PastPaperItem): string {
  if (paper.course?.id) return paper.course.id;
  if (paper.courseId) return paper.courseId;
  const code = (paper.course?.code || paper.courseCode || '').trim().toUpperCase();
  if (code) return `code-${code}`;
  return 'general';
}

function getFileTypeBadge(fileType: string | null, fileUrl: string): string {
  const t = (fileType || '').toLowerCase();
  if (t === 'pdf') return 'PDF';
  if (t === 'docx') return 'DOCX';
  if (t === 'doc') return 'DOC';
  if (t === 'image' || IMAGE_EXTS.includes(t)) return 'IMG';
  const lowerUrl = fileUrl.toLowerCase();
  if (lowerUrl.includes('.pdf')) return 'PDF';
  if (lowerUrl.includes('.docx')) return 'DOCX';
  if (lowerUrl.includes('.doc')) return 'DOC';
  if (/\.(png|jpe?g|webp|gif|svg)/.test(lowerUrl)) return 'IMG';
  return 'FILE';
}

function getFileIcon(type: string | null) {
  const t = type?.toLowerCase() || '';
  if (t === 'image' || IMAGE_EXTS.includes(t)) {
    return <ImageIcon className="h-5 w-5" aria-hidden="true" />;
  }
  if (t === 'docx' || t === 'doc') {
    return <FileIcon className="h-5 w-5" aria-hidden="true" />;
  }
  return <FileText className="h-5 w-5" aria-hidden="true" />;
}

function detectUploadedFileType(file: File): string {
  if (file.type === 'application/pdf') return 'pdf';
  if (file.type.startsWith('image/')) return 'image';
  if (
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.type === 'application/msword'
  ) {
    return file.name.toLowerCase().endsWith('.docx') ? 'docx' : 'doc';
  }
  return 'other';
}

function PastPaperFormModal({
  mode,
  paper,
  defaultCourseId,
  courseOptions,
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  paper?: PastPaperItem;
  defaultCourseId?: string | null;
  courseOptions: CourseOption[];
  onClose: () => void;
  onSaved: (savedPaper: PastPaperItem) => void;
}) {
  const [courseId, setCourseId] = useState(
    paper?.courseId || paper?.course?.id || defaultCourseId || courseOptions[0]?.id || ''
  );
  const [title, setTitle] = useState(paper?.title ?? '');
  const [category, setCategory] = useState<PastPaperCategoryKey>(
    (paper?.category && getCategoryMeta(paper.category)?.value) || 'final_exam'
  );
  const [year, setYear] = useState(paper?.year ? String(paper.year) : '');
  const [semester, setSemester] = useState(paper?.semester ?? '');
  const [description, setDescription] = useState(paper?.description ?? '');

  const [fileUrl, setFileUrl] = useState(paper?.fileUrl ?? '');
  const [fileType, setFileType] = useState(paper?.fileType ?? '');
  const [thumbnailUrl, setThumbnailUrl] = useState(paper?.thumbnailUrl ?? '');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [saving, uploading, onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    setFileName(file.name);
    setFileSize(file.size);
    const detected = detectUploadedFileType(file);
    setFileType(detected);

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(data.error || 'Upload failed');
      }
      const data = await res.json();
      setFileUrl(data.url);
      toast.success('File uploaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setError(msg);
      setFileName('');
      setFileSize(null);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Title is required');
      return;
    }
    if (mode === 'create' && !courseId) {
      setError('Please select a course');
      return;
    }
    if (!fileUrl) {
      setError('Please upload a file');
      return;
    }

    setSaving(true);
    try {
      const selectedCourse = courseOptions.find((c) => c.id === courseId);
      const url = mode === 'create' ? '/api/past-papers' : `/api/past-papers/${paper!.id}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const payload = {
        title: trimmedTitle,
        description: description.trim() || null,
        category,
        courseId: mode === 'create' ? courseId : undefined,
        courseCode: selectedCourse?.code || paper?.courseCode || null,
        year: year ? parseInt(year, 10) : null,
        semester: semester.trim() || null,
        fileUrl,
        fileType: fileType || null,
        fileSize,
        thumbnailUrl: thumbnailUrl.trim() || null,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to save past paper' }));
        throw new Error(data.error || 'Failed to save past paper');
      }

      const saved = await res.json();
      const normalized: PastPaperItem = {
        id: saved.id,
        title: saved.title,
        description: saved.description ?? null,
        courseCode: saved.courseCode ?? selectedCourse?.code ?? paper?.courseCode ?? null,
        courseId: saved.courseId ?? courseId ?? null,
        year: saved.year ?? null,
        semester: saved.semester ?? null,
        category: saved.category,
        fileUrl: saved.fileUrl,
        fileType: saved.fileType ?? null,
        thumbnailUrl: saved.thumbnailUrl ?? payload.thumbnailUrl,
        source: 'past_paper',
        course:
          saved.course ??
          (selectedCourse
            ? {
                id: selectedCourse.id,
                code: selectedCourse.code,
                title: selectedCourse.title,
                programme: selectedCourse.department ? { name: selectedCourse.department } : null,
              }
            : paper?.course ?? null),
        creator: paper?.creator ?? null,
        createdAt: saved.createdAt ?? new Date().toISOString(),
      };

      toast.success(mode === 'create' ? 'Past paper uploaded' : 'Past paper updated');
      onSaved(normalized);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save past paper';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Upload Past Paper' : `Edit ${paper?.title}`}
      onClick={() => !saving && !uploading && onClose()}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Upload Past Paper' : 'Edit Past Paper'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose a category from the 7 standardized types.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {mode === 'create' && (
            <div>
              <label
                htmlFor="pp-course"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Course *
              </label>
              <select
                id="pp-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              >
                <option value="">Select a course…</option>
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="pp-title" className="mb-1 block text-xs font-medium text-slate-700">
              Title *
            </label>
            <Input
              id="pp-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. ICT261 Final Exam 2025"
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="pp-category" className="mb-1 block text-xs font-medium text-slate-700">
              Category *
            </label>
            <select
              id="pp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as PastPaperCategoryKey)}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              {PAST_PAPER_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pp-year" className="mb-1 block text-xs font-medium text-slate-700">
                Year
              </label>
              <Input
                id="pp-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g. 2025"
                className="rounded-xl border-slate-200 bg-white text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="pp-semester"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Semester
              </label>
              <select
                id="pp-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              >
                <option value="">Optional…</option>
                <option value="Semester 1">Semester 1</option>
                <option value="Semester 2">Semester 2</option>
                <option value="Final">Final</option>
                <option value="Supplementary">Supplementary</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pp-desc" className="mb-1 block text-xs font-medium text-slate-700">
              Description
            </label>
            <Textarea
              id="pp-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes about this paper…"
              className="rounded-xl border-slate-200 bg-white text-slate-900"
            />
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700">
              {mode === 'create' ? 'File (PDF, Image, or DOCX) *' : 'Replace File (optional)'}
            </span>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-5 text-sm text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/40">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
              <span>
                {uploading
                  ? 'Uploading…'
                  : fileName
                    ? fileName
                    : fileUrl
                      ? 'Current file attached — click to replace'
                      : 'Click to choose a file'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.doc,image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <MaterialCoverPicker
            value={thumbnailUrl || null}
            onChange={(nextValue) => setThumbnailUrl(nextValue ?? '')}
            courseCode={courseOptions.find((c) => c.id === courseId)?.code ?? paper?.courseCode ?? null}
            title={title}
            fallbackKind="paper"
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || uploading}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading || !fileUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving…' : mode === 'create' ? 'Upload Past Paper' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeletePaperModal({
  paper,
  onClose,
  onDeleted,
}: {
  paper: PastPaperItem;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/past-papers/${paper.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to delete past paper' }));
        throw new Error(data.error || 'Failed to delete past paper');
      }
      toast.success('Past paper deleted');
      onDeleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete past paper';
      toast.error(msg);
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Delete ${paper.title}`}
      onClick={() => !deleting && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-slate-900">Delete past paper?</h3>
        <p className="mt-1.5 text-sm text-slate-500">
          This will permanently remove{' '}
          <span className="font-medium text-slate-900">&ldquo;{paper.title}&rdquo;</span>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PastPapersBrowser({
  title = 'Past Papers',
  initialPapers,
  fetchFromApi = !initialPapers,
  includeTutorials = true,
  editable = false,
  courseOptions = [],
}: PastPapersBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const universityFilter = searchParams.get('university') || '';
  const activeCourseKey = searchParams.get('course') || null;
  const rawCategory = searchParams.get('category');
  const activeCategory: PastPaperViewCategory = isValidViewCategory(rawCategory)
    ? rawCategory
    : 'all';

  const [papers, setPapers] = useState<PastPaperItem[]>(initialPapers ?? []);
  const [loading, setLoading] = useState(fetchFromApi);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [courseSearch, setCourseSearch] = useState('');
  const [paperSearch, setPaperSearch] = useState('');

  // Preview & CRUD modal states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewType, setPreviewType] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<PastPaperItem | null>(null);
  const [deletingPaper, setDeletingPaper] = useState<PastPaperItem | null>(null);

  useEffect(() => {
    if (!fetchFromApi) return;

    let cancelled = false;
    const params = new URLSearchParams();
    if (universityFilter) params.set('university', universityFilter);
    if (includeTutorials) params.set('includeTutorials', '1');

    async function load() {
      try {
        const res = await fetch(
          `/api/past-papers${params.toString() ? `?${params.toString()}` : ''}`
        );
        if (!res.ok) throw new Error('Failed to load past papers');
        const data = await res.json();
        if (!cancelled) {
          setPapers(Array.isArray(data) ? data : []);
          setError(false);
        }
      } catch {
        if (!cancelled) {
          setPapers([]);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [fetchFromApi, universityFilter, includeTutorials, reloadTick]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(false);
    setReloadTick((t) => t + 1);
  }, []);

  const navigate = useCallback(
    (courseKey: string | null, category: PastPaperViewCategory | null = null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (courseKey) {
        next.set('course', courseKey);
      } else {
        next.delete('course');
      }
      if (category && category !== 'all') {
        next.set('category', category);
      } else {
        next.delete('category');
      }
      setPaperSearch('');
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const courseGroups = useMemo<CourseGroup[]>(() => {
    const map = new Map<string, CourseGroup>();
    for (const paper of papers) {
      const key = getCourseGroupKey(paper);
      const code = (paper.course?.code || paper.courseCode || 'General').trim();
      const courseTitle =
        paper.course?.title || (code === 'General' ? 'Uncategorized Papers' : code);
      const department = paper.course?.programme?.name ?? null;
      const description = paper.course?.description ?? null;

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          courseId: paper.course?.id ?? paper.courseId ?? null,
          code,
          title: courseTitle,
          description,
          department,
          papers: [],
          counts: { all: 0 },
          activeCategoryCount: 0,
        };
        for (const cat of PAST_PAPER_CATEGORIES) {
          group.counts[cat.value] = 0;
        }
        map.set(key, group);
      }
      group.papers.push(paper);
      group.counts.all += 1;
      group.counts[paper.category] = (group.counts[paper.category] ?? 0) + 1;
    }

    for (const group of map.values()) {
      group.activeCategoryCount = PAST_PAPER_CATEGORIES.filter(
        (cat) => (group.counts[cat.value] ?? 0) > 0
      ).length;
    }

    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [papers]);

  const filteredCourseGroups = useMemo(() => {
    if (!courseSearch.trim()) return courseGroups;
    const q = courseSearch.trim().toLowerCase();
    return courseGroups.filter(
      (g) =>
        g.code.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        (g.department?.toLowerCase() || '').includes(q)
    );
  }, [courseGroups, courseSearch]);

  const activeCourse = useMemo(() => {
    if (!activeCourseKey) return null;
    return courseGroups.find((g) => g.key === activeCourseKey) ?? null;
  }, [courseGroups, activeCourseKey]);

  const coursePapers = useMemo(() => activeCourse?.papers ?? [], [activeCourse]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: coursePapers.length };
    for (const cat of PAST_PAPER_CATEGORIES) {
      counts[cat.value] = 0;
    }
    for (const paper of coursePapers) {
      counts[paper.category] = (counts[paper.category] ?? 0) + 1;
    }
    return counts;
  }, [coursePapers]);

  const visibleCategories = useMemo(
    () =>
      editable
        ? PAST_PAPER_CATEGORIES
        : PAST_PAPER_CATEGORIES.filter((cat) => (categoryCounts[cat.value] ?? 0) > 0),
    [editable, categoryCounts]
  );

  const filteredPapers = useMemo(() => {
    let result = coursePapers;
    if (activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }
    if (paperSearch.trim()) {
      const q = paperSearch.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.description?.toLowerCase() || '').includes(q) ||
          (CATEGORY_LABELS[p.category]?.toLowerCase() || '').includes(q)
      );
    }
    return result;
  }, [coursePapers, activeCategory, paperSearch]);

  const groupedByCategory = useMemo(() => {
    return PAST_PAPER_CATEGORIES.map((cat) => ({
      cat,
      items: filteredPapers.filter((p) => p.category === cat.value),
    })).filter((section) => section.items.length > 0);
  }, [filteredPapers]);

  const handlePreview = (paper: PastPaperItem) => {
    const badge = getFileTypeBadge(paper.fileType, paper.fileUrl);
    if (badge === 'DOCX' || badge === 'DOC') {
      window.open(getInlineUrl(paper.fileUrl), '_blank', 'noopener,noreferrer');
      return;
    }
    setPreviewUrl(getInlineUrl(paper.fileUrl));
    setPreviewTitle(paper.title);
    setPreviewType(paper.fileType);
  };

  const closePreview = () => {
    setPreviewUrl(null);
    setPreviewTitle('');
    setPreviewType(null);
  };

  const handleCreated = (created: PastPaperItem) => {
    setCreateOpen(false);
    setPapers((prev) => [created, ...prev]);
    router.refresh();
  };

  const handleUpdated = (updated: PastPaperItem) => {
    setEditingPaper(null);
    setPapers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    router.refresh();
  };

  const handleDeleted = () => {
    if (!deletingPaper) return;
    const deletedId = deletingPaper.id;
    setDeletingPaper(null);
    setPapers((prev) => prev.filter((p) => p.id !== deletedId));
    router.refresh();
  };

  const renderPaperCard = (paper: PastPaperItem) => {
    const canEditOrDelete = editable && paper.source !== 'tutorial_sheet';
    const fileBadge = getFileTypeBadge(paper.fileType, paper.fileUrl);
    const catLabel = CATEGORY_LABELS[paper.category] || paper.category;

    return (
      <article
        key={paper.id}
        className="flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        {paper.thumbnailUrl ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100">
            <MaterialCoverDisplay
              value={paper.thumbnailUrl}
              alt={paper.title}
              fallbackKind="paper"
              compact
            />
          </div>
        ) : null}
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            {getFileIcon(paper.fileType)}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-semibold text-slate-900 text-sm leading-snug">
              {paper.title}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {catLabel}
              </span>
              <span className="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-500 uppercase">
                {fileBadge}
              </span>
            </div>
            {paper.description && (
              <p className="mt-1.5 line-clamp-1 text-xs text-slate-500">{paper.description}</p>
            )}
          </div>
          {canEditOrDelete && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setEditingPaper(paper)}
                title="Edit"
                aria-label={`Edit ${paper.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setDeletingPaper(paper)}
                title="Delete"
                aria-label={`Delete ${paper.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handlePreview(paper)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            View
          </button>
          <a
            href={paper.fileUrl}
            download
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download
          </a>
        </div>
      </article>
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-page space-y-6">
        <div className="h-10 w-64 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-page">
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-600" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Failed to load past papers</h3>
          <p className="mt-1 mb-4 text-sm text-slate-500">
            Something went wrong while fetching past papers. Please try again.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-page space-y-6 bg-[#F8FAFC]">
      {/* LEVEL 1: COURSE DIRECTORY */}
      {!activeCourseKey ? (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-1 sm:justify-end">
              <div className="w-full sm:max-w-sm">
                <SearchInput
                  placeholder="Search by course name, code, or department..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  aria-label="Search courses"
                  className="rounded-xl border-slate-200 bg-white text-slate-900"
                />
              </div>

              {editable && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload Past Paper
                </button>
              )}
            </div>
          </div>

          {filteredCourseGroups.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center shadow-xs">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                {courseGroups.length === 0 ? 'No past papers yet' : 'No courses match your search'}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {courseGroups.length === 0
                  ? editable
                    ? 'Upload your first past paper to create a course folder.'
                    : 'Past papers will appear here once uploaded.'
                  : 'Try searching with a different course name, code, or department.'}
              </p>
              {editable && courseGroups.length === 0 && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload Past Paper
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourseGroups.map((group) => (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => navigate(group.key, 'all')}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition cursor-pointer hover:border-blue-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {group.code}
                      </span>
                      {group.department && (
                        <span className="inline-flex max-w-full truncate items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {group.department}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {group.title}
                    </h2>
                    {group.description && (
                      <p className="mt-1 line-clamp-1 text-sm text-slate-500">
                        {group.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
                    <div className="flex items-center gap-3">
                      <span>
                        {group.counts.all} {group.counts.all === 1 ? 'Paper' : 'Papers'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span>
                        {group.activeCategoryCount}{' '}
                        {group.activeCategoryCount === 1 ? 'Category' : 'Categories'}
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : !activeCourse ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">Course not found</h3>
          <p className="mt-1 mb-4 text-sm text-slate-500">
            This course does not have any available past papers right now.
          </p>
          <button
            type="button"
            onClick={() => navigate(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to Past Papers
          </button>
        </div>
      ) : (
        /* LEVEL 2: COURSE PAST PAPERS VIEW */
        <>
          <div className="space-y-4">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm">
              <button
                type="button"
                onClick={() => navigate(null)}
                className="font-medium text-slate-500 transition hover:text-blue-600"
              >
                Past Papers
              </button>
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span className="font-medium text-slate-900">
                {activeCourse.code} — {activeCourse.title}
              </span>
            </nav>

            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {activeCourse.code}
                  </span>
                  {activeCourse.department && (
                    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {activeCourse.department}
                    </span>
                  )}
                </div>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">{activeCourse.title}</h1>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="w-full sm:w-72">
                  <SearchInput
                    placeholder="Search papers in this course..."
                    value={paperSearch}
                    onChange={(e) => setPaperSearch(e.target.value)}
                    aria-label="Search papers in this course"
                    className="rounded-xl border-slate-200 bg-white text-slate-900"
                  />
                </div>

                {editable && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Upload Past Paper
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Bar */}
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar"
              role="tablist"
              aria-label="Past paper categories"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'all'}
                onClick={() => navigate(activeCourse.key, 'all')}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  activeCategory === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>All</span>
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums ${
                    activeCategory === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {categoryCounts.all ?? 0}
                </span>
              </button>

              {visibleCategories.map((cat) => {
                const isActive = activeCategory === cat.value;
                const count = categoryCounts[cat.value] ?? 0;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => navigate(activeCourse.key, cat.value)}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Papers Content */}
          {filteredPapers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center shadow-xs">
              <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">No papers found</h3>
              <p className="mt-1 text-sm text-slate-500">
                {paperSearch
                  ? 'Try clearing your search query.'
                  : editable
                    ? 'Upload a paper to populate this category.'
                    : 'No papers are available in this category yet.'}
              </p>
            </div>
          ) : activeCategory === 'all' ? (
            <div className="space-y-6">
              {groupedByCategory.map(({ cat, items }) => (
                <section key={cat.value} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{cat.label}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                      {items.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {items.map(renderPaperCard)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPapers.map(renderPaperCard)}
            </div>
          )}
        </>
      )}

      {/* Document Preview Viewer */}
      <FileViewer
        isOpen={!!previewUrl}
        onClose={closePreview}
        fileUrl={previewUrl || ''}
        title={previewTitle}
        fileType={previewType}
        downloadUrl={
          previewUrl ? previewUrl.replace('fl_attachment:false/', '') : undefined
        }
      />

      {/* Admin Upload Modal */}
      {createOpen && (
        <PastPaperFormModal
          mode="create"
          defaultCourseId={activeCourse?.courseId ?? null}
          courseOptions={courseOptions}
          onClose={() => setCreateOpen(false)}
          onSaved={handleCreated}
        />
      )}

      {/* Admin Edit Modal */}
      {editingPaper && (
        <PastPaperFormModal
          mode="edit"
          paper={editingPaper}
          courseOptions={courseOptions}
          onClose={() => setEditingPaper(null)}
          onSaved={handleUpdated}
        />
      )}

      {/* Admin Delete Confirmation Modal */}
      {deletingPaper && (
        <DeletePaperModal
          paper={deletingPaper}
          onClose={() => setDeletingPaper(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
