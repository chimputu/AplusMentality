'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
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
  Plus,
  RefreshCw,
} from 'lucide-react';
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

interface PastPapersBrowserProps {
  title?: string;
  subtitle?: string;
  initialPapers?: PastPaperItem[];
  fetchFromApi?: boolean;
  includeTutorials?: boolean;
  uploadHref?: string;
  uploadLabel?: string;
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'];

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

export function PastPapersBrowser({
  title = 'Past Papers',
  subtitle = 'Choose a category to browse past exams, tests, quizzes, assignments, and tutorial sheets',
  initialPapers,
  fetchFromApi = !initialPapers,
  includeTutorials = true,
  uploadHref,
  uploadLabel = 'Upload Paper',
}: PastPapersBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const universityFilter = searchParams.get('university') || '';
  const rawCategory = searchParams.get('category');
  const activeCategory: PastPaperViewCategory | null = isValidViewCategory(rawCategory)
    ? rawCategory
    : null;

  const [papers, setPapers] = useState<PastPaperItem[]>(initialPapers ?? []);
  const [loading, setLoading] = useState(fetchFromApi);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');

  // Preview modal state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewType, setPreviewType] = useState<string | null>(null);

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

  const navigateToCategory = useCallback(
    (category: PastPaperViewCategory | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (category) {
        next.set('category', category);
      } else {
        next.delete('category');
      }
      setSearch('');
      setYearFilter('');
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: papers.length };
    for (const cat of PAST_PAPER_CATEGORIES) {
      counts[cat.value] = 0;
    }
    for (const paper of papers) {
      counts[paper.category] = (counts[paper.category] ?? 0) + 1;
    }
    return counts;
  }, [papers]);

  const years = useMemo(() => {
    const list = papers
      .filter((p) => !activeCategory || activeCategory === 'all' || p.category === activeCategory)
      .map((p) => p.year)
      .filter((y): y is number => typeof y === 'number' && !Number.isNaN(y));
    return [...new Set(list)].sort((a, b) => b - a);
  }, [papers, activeCategory]);

  const filteredPapers = useMemo(() => {
    let result = papers;
    if (activeCategory && activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.courseCode?.toLowerCase() || '').includes(q) ||
          (p.course?.code?.toLowerCase() || '').includes(q) ||
          (p.course?.title?.toLowerCase() || '').includes(q) ||
          (p.description?.toLowerCase() || '').includes(q)
      );
    }
    if (yearFilter) {
      result = result.filter((p) => String(p.year) === yearFilter);
    }
    return result;
  }, [papers, activeCategory, search, yearFilter]);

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

  // Hub View: Category Cards
  if (!activeCategory) {
    return (
      <div className="max-w-page mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <FolderOpen className="w-3.5 h-3.5 text-primary" />
              {papers.length} {papers.length === 1 ? 'item' : 'items'} available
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PAST_PAPER_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat.value] ?? 0;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => navigateToCategory(cat.value)}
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

          {/* All Past Papers Card */}
          <button
            type="button"
            onClick={() => navigateToCategory('all')}
            className="group text-left bg-card rounded-2xl border border-border hover:border-primary/40 p-6 shadow-sm hover:shadow-md transition-all flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                {getCategoryIcon('all', 'w-6 h-6')}
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {papers.length} {papers.length === 1 ? 'file' : 'files'}
              </span>
            </div>

            <h2 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
              All Categories
            </h2>
            <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed flex-1">
              View and search across exams, tests, quizzes, assignments, and tutorial sheets together.
            </p>

            <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-sm font-medium text-primary">
              <span>View all papers</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // Categorized List View
  const activeMeta = activeCategory === 'all' ? undefined : getCategoryMeta(activeCategory);

  return (
    <div className="max-w-page mx-auto space-y-6">
      {/* Header + Back */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateToCategory(null)}
            className="inline-flex items-center gap-2 min-h-11 px-3 -ml-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Categories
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
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              activeMeta
                ? `${activeMeta.iconBgClass} ${activeMeta.iconTextClass}`
                : 'bg-primary/10 text-primary'
            }`}
          >
            {getCategoryIcon(activeCategory, 'w-6 h-6')}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {CATEGORY_PLURAL_LABELS[activeCategory] || 'Past Papers'}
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
          aria-selected={activeCategory === 'all'}
          onClick={() => navigateToCategory('all')}
          className={`shrink-0 inline-flex items-center gap-2 min-h-11 px-4 py-2 rounded-full text-sm font-medium border transition ${
            activeCategory === 'all'
              ? 'bg-primary text-white border-primary shadow-sm'
              : 'bg-card text-foreground border-border hover:bg-muted'
          }`}
        >
          All
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs ${
              activeCategory === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {categoryCounts.all ?? 0}
          </span>
        </button>

        {PAST_PAPER_CATEGORIES.map((cat) => {
          const isSelected = activeCategory === cat.value;
          const count = categoryCounts[cat.value] ?? 0;
          return (
            <button
              key={cat.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => navigateToCategory(cat.value)}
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
            No {CATEGORY_PLURAL_LABELS[activeCategory]?.toLowerCase() || 'papers'} found
          </h3>
          <p className="text-muted-foreground text-sm mb-4">
            {search || yearFilter
              ? 'Try clearing your search or year filter.'
              : 'Items added to this category will appear here.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {(search || yearFilter) && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setYearFilter('');
                }}
              >
                Clear filters
              </Button>
            )}
            <Button variant="outline" onClick={() => navigateToCategory(null)}>
              <ArrowLeft className="w-4 h-4" />
              All Categories
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPapers.map((paper) => (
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
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                    CATEGORY_COLORS[paper.category] ||
                    'bg-muted text-foreground'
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
          ))}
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
    </div>
  );
}
