'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Calendar,
  ClipboardList,
  Download,
  ExternalLink,
  File as FileIcon,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import { getInlineUrl } from '@/lib/cloudinary-url';
import FileViewer from '@/components/FileViewer';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  CATEGORY_PLURAL_LABELS,
  PAST_PAPER_CATEGORIES,
  getCategoryMeta,
  isValidViewCategory,
  type PastPaperCategoryKey,
  type PastPaperViewCategory,
} from '@/lib/past-papers/categories';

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
  source?: 'past_paper' | 'tutorial_sheet';
  course?: {
    id?: string;
    code: string;
    title: string;
  } | null;
  creator?: {
    name: string | null;
  } | null;
  createdAt: string;
}

interface CourseGroup {
  key: string;
  code: string;
  title: string;
  papers: PastPaperItem[];
  counts: Record<string, number>;
}

interface PastPapersBrowserProps {
  title?: string;
  subtitle?: string;
  initialPapers?: PastPaperItem[];
  fetchFromApi?: boolean;
  includeTutorials?: boolean;
  uploadHref?: string;
  uploadLabel?: string;
  editable?: boolean;
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'];

function getCourseGroupKey(paper: PastPaperItem): string {
  if (paper.course?.id) return paper.course.id;
  if (paper.courseId) return paper.courseId;
  const code = (paper.course?.code || paper.courseCode || '').trim().toUpperCase();
  if (code) return `code-${code}`;
  return 'general';
}

function getCategoryIcon(category: PastPaperCategoryKey | 'all', className = 'w-6 h-6') {
  switch (category) {
    case 'final_exam':
      return <GraduationCap className={className} />;
    case 'test':
      return <ClipboardList className={className} />;
    case 'quiz':
      return <FileQuestion className={className} />;
    case 'assignment':
      return <BookOpenCheck className={className} />;
    case 'tutorial_sheet':
      return <FileSpreadsheet className={className} />;
    default:
      return <Layers className={className} />;
  }
}

function getFileIcon(type: string | null) {
  const t = type?.toLowerCase() || '';
  if (t === 'pdf') return <FileText className="w-5 h-5 text-destructive" />;
  if (t === 'image' || IMAGE_EXTS.includes(t)) {
    return <ImageIcon className="w-5 h-5 text-primary" />;
  }
  if (t === 'docx' || t === 'doc') {
    return <FileIcon className="w-5 h-5 text-indigo-500" />;
  }
  return <FileText className="w-5 h-5 text-muted-foreground" />;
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
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-foreground">Delete past paper?</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          This will permanently remove{' '}
          <span className="font-medium text-foreground">&ldquo;{paper.title}&rdquo;</span>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PastPapersBrowser({
  title = 'Past Papers',
  subtitle = 'Select a course card to browse its past exams, tests, quizzes, assignments, and tutorial sheets',
  initialPapers,
  fetchFromApi = !initialPapers,
  includeTutorials = true,
  uploadHref,
  uploadLabel = 'Add Paper',
  editable = false,
}: PastPapersBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const universityFilter = searchParams.get('university') || '';
  const activeCourseKey = searchParams.get('course') || null;
  const rawCategory = searchParams.get('category');
  const activeCategory: PastPaperViewCategory | null = isValidViewCategory(rawCategory)
    ? rawCategory
    : null;

  const [papers, setPapers] = useState<PastPaperItem[]>(initialPapers ?? []);
  const [loading, setLoading] = useState(fetchFromApi);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [courseSearch, setCourseSearch] = useState('');
  const [paperSearch, setPaperSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');

  // Preview & Delete modal states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewType, setPreviewType] = useState<string | null>(null);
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
    (courseKey: string | null, category: PastPaperViewCategory | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (courseKey) {
        next.set('course', courseKey);
      } else {
        next.delete('course');
      }
      if (category) {
        next.set('category', category);
      } else {
        next.delete('category');
      }
      setPaperSearch('');
      setYearFilter('');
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
      const titleText =
        paper.course?.title || (code === 'General' ? 'Uncategorized Papers' : code);

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          code,
          title: titleText,
          papers: [],
          counts: { all: 0 },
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

    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [papers]);

  const filteredCourseGroups = useMemo(() => {
    if (!courseSearch.trim()) return courseGroups;
    const q = courseSearch.trim().toLowerCase();
    return courseGroups.filter(
      (g) => g.code.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)
    );
  }, [courseGroups, courseSearch]);

  const activeCourse = useMemo(() => {
    if (!activeCourseKey) return null;
    return courseGroups.find((g) => g.key === activeCourseKey) ?? null;
  }, [courseGroups, activeCourseKey]);

  const scopedPapers = useMemo(
    () => (activeCourse ? activeCourse.papers : papers),
    [activeCourse, papers]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: scopedPapers.length };
    for (const cat of PAST_PAPER_CATEGORIES) {
      counts[cat.value] = 0;
    }
    for (const paper of scopedPapers) {
      counts[paper.category] = (counts[paper.category] ?? 0) + 1;
    }
    return counts;
  }, [scopedPapers]);

  const years = useMemo(() => {
    const list = scopedPapers
      .filter((p) => !activeCategory || activeCategory === 'all' || p.category === activeCategory)
      .map((p) => p.year)
      .filter((y): y is number => typeof y === 'number' && !Number.isNaN(y));
    return [...new Set(list)].sort((a, b) => b - a);
  }, [scopedPapers, activeCategory]);

  const filteredPapers = useMemo(() => {
    let result = scopedPapers;
    if (activeCategory && activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }
    if (paperSearch.trim()) {
      const q = paperSearch.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.courseCode?.toLowerCase() || '').includes(q) ||
          (p.course?.code?.toLowerCase() || '').includes(q) ||
          (p.description?.toLowerCase() || '').includes(q)
      );
    }
    if (yearFilter) {
      result = result.filter((p) => String(p.year) === yearFilter);
    }
    return result;
  }, [scopedPapers, activeCategory, paperSearch, yearFilter]);

  const handlePreview = (paper: PastPaperItem) => {
    const t = paper.fileType?.toLowerCase() || '';
    if (t === 'docx' || t === 'doc') {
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

  const handleDeleted = () => {
    if (!deletingPaper) return;
    const deletedId = deletingPaper.id;
    setDeletingPaper(null);
    if (fetchFromApi) {
      setPapers((prev) => prev.filter((p) => p.id !== deletedId));
    } else {
      setPapers((prev) => prev.filter((p) => p.id !== deletedId));
      router.refresh();
    }
  };

  if (loading) {
    return (
      <div className="max-w-page mx-auto space-y-6">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-lg bg-muted animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded bg-muted animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-40 rounded-2xl border border-border bg-card p-6 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-page mx-auto">
        <div className="text-center py-12 bg-card rounded-2xl border border-border">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-foreground mb-1">
            Failed to load past papers
          </h3>
          <p className="text-muted-foreground mb-4">
            Something went wrong while fetching data. Please try again.
          </p>
          <Button variant="default" size="lg" onClick={handleRetry}>
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // LEVEL 1: Course Cards Hub (no course and no category selected)
  if (!activeCourseKey && !activeCategory) {
    return (
      <div className="max-w-page mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <FolderOpen className="w-3.5 h-3.5 text-primary" />
              {courseGroups.length} {courseGroups.length === 1 ? 'course' : 'courses'} · {papers.length}{' '}
              {papers.length === 1 ? 'item' : 'items'}
            </span>
            {uploadHref && (
              <Link
                href={uploadHref}
                className="inline-flex items-center gap-2 min-h-11 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
              >
                <Plus className="w-4 h-4" />
                {uploadLabel}
              </Link>
            )}
          </div>
        </div>

        {papers.length === 0 ? (
          <div className="text-center py-14 bg-card rounded-2xl border border-border">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-foreground">No past papers yet</h3>
            <p className="text-muted-foreground text-sm mt-1 mb-5">
              {uploadHref
                ? 'Upload your first past paper or tutorial sheet to get started.'
                : 'Past papers and tutorial sheets will appear here once uploaded.'}
            </p>
            {uploadHref && (
              <Link
                href={uploadHref}
                className="inline-flex items-center gap-2 min-h-11 px-5 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
              >
                <Plus className="w-4 h-4" />
                {uploadLabel}
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 min-w-0">
                <SearchInput
                  placeholder="Search courses by code or title..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  aria-label="Search courses"
                />
              </div>
              <Button
                variant="outline"
                className="min-h-11 gap-2"
                onClick={() => navigate(null, 'all')}
              >
                <Layers className="w-4 h-4" />
                Browse All Items
              </Button>
            </div>

            {filteredCourseGroups.length === 0 ? (
              <div className="text-center py-12 bg-card rounded-2xl border border-border">
                <BookOpen className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">
                  No courses match &ldquo;{courseSearch}&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCourseGroups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    onClick={() => navigate(group.key, null)}
                    className="group text-left bg-card rounded-2xl border border-border hover:border-primary/40 p-5 shadow-sm hover:shadow-md transition-all flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                        {group.counts.all} {group.counts.all === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <span className="text-xs font-mono font-semibold text-primary">
                      {group.code}
                    </span>
                    <h2 className="text-base font-semibold text-foreground mt-0.5 line-clamp-2 group-hover:text-primary transition-colors">
                      {group.title}
                    </h2>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {PAST_PAPER_CATEGORIES.filter((cat) => (group.counts[cat.value] ?? 0) > 0).map(
                        (cat) => (
                          <span
                            key={cat.value}
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${cat.badgeClass}`}
                          >
                            {group.counts[cat.value]} {cat.pluralLabel}
                          </span>
                        )
                      )}
                    </div>

                    <div className="mt-auto pt-4 border-t border-border/60 flex items-center justify-between text-sm font-medium text-primary">
                      <span>View categories</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // LEVEL 2: Categories inside a specific course
  if (activeCourseKey && !activeCategory) {
    if (!activeCourse) {
      return (
        <div className="max-w-page mx-auto">
          <div className="text-center py-12 bg-card rounded-2xl border border-border">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-foreground mb-1">Course not found</h3>
            <p className="text-muted-foreground text-sm mb-4">
              This course has no available past papers right now.
            </p>
            <Button variant="outline" onClick={() => navigate(null, null)}>
              <ArrowLeft className="w-4 h-4" />
              Back to Courses
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-page mx-auto space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(null, null)}
              className="inline-flex items-center gap-2 min-h-11 px-3 -ml-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Courses
            </button>

            {uploadHref && (
              <Link
                href={uploadHref}
                className="inline-flex items-center gap-2 min-h-11 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
              >
                <Plus className="w-4 h-4" />
                {uploadLabel}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-mono font-semibold text-primary">
                {activeCourse.code}
              </span>
              <h1 className="text-2xl font-bold text-foreground">{activeCourse.title}</h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                Choose a category to view, download{editable ? ', edit, or delete' : ''} papers for{' '}
                {activeCourse.code}.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PAST_PAPER_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat.value] ?? 0;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => navigate(activeCourse.key, cat.value)}
                className={`group text-left bg-card rounded-2xl border border-border ${cat.accentBorderHover} p-6 shadow-sm hover:shadow-md transition-all flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className={`w-12 h-12 rounded-xl ${cat.iconBgClass} ${cat.iconTextClass} flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}
                  >
                    {getCategoryIcon(cat.value, 'w-6 h-6')}
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                    {count} {count === 1 ? 'file' : 'files'}
                  </span>
                </div>

                <h2 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                  {cat.pluralLabel}
                </h2>
                <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed flex-1">
                  {cat.description}
                </p>

                <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-sm font-medium text-primary">
                  <span>Browse {cat.pluralLabel.toLowerCase()}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => navigate(activeCourse.key, 'all')}
            className="group text-left bg-card rounded-2xl border border-border hover:border-primary/40 p-6 shadow-sm hover:shadow-md transition-all flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                {getCategoryIcon('all', 'w-6 h-6')}
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {activeCourse.counts.all} {activeCourse.counts.all === 1 ? 'file' : 'files'}
              </span>
            </div>

            <h2 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
              All in {activeCourse.code}
            </h2>
            <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed flex-1">
              View every exam, test, quiz, assignment, and tutorial sheet for this course.
            </p>

            <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-sm font-medium text-primary">
              <span>View all</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // LEVEL 3: Categorized Paper List (scoped to course when activeCourseKey is set)
  const resolvedCategory: PastPaperViewCategory = activeCategory ?? 'all';
  const activeMeta = resolvedCategory === 'all' ? undefined : getCategoryMeta(resolvedCategory);

  return (
    <div className="max-w-page mx-auto space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(activeCourse ? activeCourse.key : null, null)}
              className="inline-flex items-center gap-2 min-h-11 px-3 -ml-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition"
            >
              <ArrowLeft className="w-4 h-4" />
              {activeCourse ? `Back to ${activeCourse.code} Categories` : 'Back to Courses'}
            </button>
            {activeCourse && (
              <button
                type="button"
                onClick={() => navigate(null, null)}
                className="inline-flex items-center min-h-11 px-3 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                All Courses
              </button>
            )}
          </div>

          {uploadHref && (
            <Link
              href={uploadHref}
              className="inline-flex items-center gap-2 min-h-11 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
            >
              <Plus className="w-4 h-4" />
              {uploadLabel}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              activeMeta
                ? `${activeMeta.iconBgClass} ${activeMeta.iconTextClass}`
                : 'bg-primary/10 text-primary'
            }`}
          >
            {getCategoryIcon(resolvedCategory, 'w-6 h-6')}
          </div>
          <div>
            {activeCourse && (
              <span className="text-xs font-mono font-semibold text-primary">
                {activeCourse.code} · {activeCourse.title}
              </span>
            )}
            <h1 className="text-2xl font-bold text-foreground">
              {CATEGORY_PLURAL_LABELS[resolvedCategory] || 'Past Papers'}
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              {activeMeta?.description ||
                'All past papers and tutorial sheets across every category.'}
            </p>
          </div>
        </div>
      </div>

      {/* Category Switcher Tabs */}
      <div
        className="flex flex-nowrap gap-2 overflow-x-auto pb-1 hide-scrollbar"
        role="tablist"
        aria-label="Past paper categories"
      >
        <button
          type="button"
          role="tab"
          aria-selected={resolvedCategory === 'all'}
          onClick={() => navigate(activeCourse ? activeCourse.key : null, 'all')}
          className={`shrink-0 inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-full text-sm font-medium border transition ${
            resolvedCategory === 'all'
              ? 'bg-primary text-white border-primary shadow-sm'
              : 'bg-card text-foreground border-border hover:bg-muted'
          }`}
        >
          All
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs ${
              resolvedCategory === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {categoryCounts.all ?? 0}
          </span>
        </button>

        {PAST_PAPER_CATEGORIES.map((cat) => {
          const isSelected = resolvedCategory === cat.value;
          const count = categoryCounts[cat.value] ?? 0;
          return (
            <button
              key={cat.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => navigate(activeCourse ? activeCourse.key : null, cat.value)}
              className={`shrink-0 inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-full text-sm font-medium border transition ${
                isSelected
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-card text-foreground border-border hover:bg-muted'
              }`}
            >
              {cat.pluralLabel}
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 min-w-0">
          <SearchInput
            placeholder="Search by title, course code, or description..."
            value={paperSearch}
            onChange={(e) => setPaperSearch(e.target.value)}
            aria-label="Search past papers"
          />
        </div>

        {years.length > 0 && (
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Filter by year"
            className="min-h-11 border border-control-border rounded-lg px-4 py-2 bg-card text-foreground text-sm"
          >
            <option value="">All Years</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Result Count */}
      <p className="text-sm text-muted-foreground">
        {filteredPapers.length} {filteredPapers.length === 1 ? 'item' : 'items'} found
      </p>

      {/* Papers Grid */}
      {filteredPapers.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-2xl border border-border">
          <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-base font-semibold text-foreground mb-1">
            No {CATEGORY_PLURAL_LABELS[resolvedCategory]?.toLowerCase() || 'papers'} found
          </h3>
          <p className="text-muted-foreground text-sm mb-4">
            {paperSearch || yearFilter
              ? 'Try clearing your search or year filter.'
              : 'Items added to this category will appear here.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {(paperSearch || yearFilter) && (
              <Button
                variant="outline"
                onClick={() => {
                  setPaperSearch('');
                  setYearFilter('');
                }}
              >
                Clear filters
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => navigate(activeCourse ? activeCourse.key : null, null)}
            >
              <ArrowLeft className="w-4 h-4" />
              {activeCourse ? 'Categories' : 'All Courses'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPapers.map((paper) => {
            const canEditOrDelete = editable && paper.source !== 'tutorial_sheet';
            return (
              <div
                key={paper.id}
                className="bg-card border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition flex flex-col"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    {getFileIcon(paper.fileType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-foreground line-clamp-2">
                      {paper.title}
                    </h3>
                    {(paper.courseCode || paper.course?.code) && (
                      <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                        {paper.courseCode || paper.course?.code}
                      </p>
                    )}
                  </div>
                  {canEditOrDelete && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Link
                        href={`/admin/past-papers/${paper.id}/edit`}
                        aria-label={`Edit ${paper.title}`}
                        title="Edit"
                        className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeletingPaper(paper)}
                        aria-label={`Delete ${paper.title}`}
                        title="Delete"
                        className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                      CATEGORY_COLORS[paper.category] || 'bg-muted text-foreground'
                    }`}
                  >
                    {CATEGORY_LABELS[paper.category] || paper.category}
                  </span>
                  {paper.source === 'tutorial_sheet' && (
                    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-muted text-muted-foreground">
                      Course Tutorial
                    </span>
                  )}
                </div>

                {paper.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {paper.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-4 mt-auto">
                  {paper.year && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {paper.year}
                    </span>
                  )}
                  {paper.semester && <span>• {paper.semester}</span>}
                  {paper.creator?.name && <span>• {paper.creator.name}</span>}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="default"
                    className="flex-1 min-h-11 gap-1.5"
                    onClick={() => handlePreview(paper)}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </Button>
                  <a
                    href={paper.fileUrl}
                    download
                    className="inline-flex items-center justify-center min-h-11 min-w-11 bg-muted hover:bg-muted/80 text-foreground px-3 py-2 rounded-lg text-sm font-medium transition"
                    title="Download"
                    aria-label={`Download ${paper.title}`}
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
