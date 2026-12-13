'use client';

// Create/edit form for a BlogPost, used by the admin publishing pages.
// SUPER_ADMIN picks any institution (or none for platform-wide posts);
// University Admins are locked to their own institution.
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BLOG_CATEGORIES, type BlogCategoryKey } from '@/lib/blog';
import { createBlogPost, updateBlogPost } from '@/lib/actions/blog';
import { cn } from '@/lib/utils';

export interface BlogPostFormInitial {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  universityId: string | null;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  isPublished: boolean;
}

interface BlogPostFormProps {
  initial?: BlogPostFormInitial;
  universities: Array<{ id: string; name: string }>;
  isSuperAdmin: boolean;
  lockedUniversityId?: string | null;
  lockedUniversityName?: string | null;
}

const inputClassName =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const labelClassName = 'mb-1.5 block text-xs font-medium text-slate-500';

export function BlogPostForm({
  initial,
  universities,
  isSuperAdmin,
  lockedUniversityId,
  lockedUniversityName,
}: BlogPostFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [category, setCategory] = useState<BlogCategoryKey>(
    (BLOG_CATEGORIES.some((c) => c.key === initial?.category) ? initial?.category : 'PLATFORM_UPDATES') as BlogCategoryKey,
  );
  const [universityId, setUniversityId] = useState(
    initial?.universityId ?? lockedUniversityId ?? '',
  );
  const [sourceName, setSourceName] = useState(initial?.sourceName ?? '');
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? '');
  const [publishedAt, setPublishedAt] = useState(
    initial?.publishedAt
      ? initial.publishedAt.slice(0, 16)
      : new Date().toISOString().slice(0, 16),
  );
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const input = {
        title,
        summary,
        content,
        category,
        universityId: universityId || null,
        sourceName,
        sourceUrl,
        publishedAt: publishedAt || null,
        isPublished,
      };
      if (initial) {
        await updateBlogPost(initial.id, input);
        toast.success('Post updated');
        router.push('/admin/blog');
      } else {
        const post = await createBlogPost(input);
        toast.success('Post created');
        router.push(`/blog/${post.slug}`);
      }
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save post';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="blog-title" className={labelClassName}>Title *</label>
        <input
          id="blog-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="Post headline"
          className={inputClassName}
        />
      </div>

      <div>
        <label htmlFor="blog-summary" className={labelClassName}>Summary *</label>
        <textarea
          id="blog-summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          required
          rows={2}
          placeholder="One or two sentences shown on the blog index"
          className={cn(inputClassName, 'resize-none')}
        />
      </div>

      <div>
        <label htmlFor="blog-content" className={labelClassName}>Content *</label>
        <textarea
          id="blog-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
          rows={10}
          placeholder="Separate paragraphs with a blank line"
          className={cn(inputClassName, 'resize-y')}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="blog-category" className={labelClassName}>Category *</label>
          <select
            id="blog-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as BlogCategoryKey)}
            className={inputClassName}
          >
            {BLOG_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="blog-university" className={labelClassName}>University tag</label>
          {isSuperAdmin ? (
            <select
              id="blog-university"
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className={inputClassName}
            >
              <option value="">None (platform-wide)</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          ) : lockedUniversityName ? (
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3.5 py-2.5 text-sm text-blue-700">
              Locked to: {lockedUniversityName}
            </p>
          ) : (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500">
              No institution assigned to your account
            </p>
          )}
        </div>
        <div>
          <label htmlFor="blog-source-name" className={labelClassName}>Source name *</label>
          <input
            id="blog-source-name"
            type="text"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            required
            placeholder="e.g. HELSB — News"
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="blog-source-url" className={labelClassName}>Source URL *</label>
          <input
            id="blog-source-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            required
            placeholder="https://…"
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="blog-published-at" className={labelClassName}>Publication date</label>
          <input
            id="blog-published-at"
            type="datetime-local"
            value={publishedAt}
            onChange={(e) => setPublishedAt(e.target.value)}
            className={inputClassName}
          />
        </div>
        <div className="flex items-end pb-1">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Published (visible on /blog)
          </label>
        </div>
      </div>

      {formError && (
        <p role="alert" className="text-sm text-red-600">{formError}</p>
      )}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          disabled={submitting}
          className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving...
            </>
          ) : initial ? (
            'Save Changes'
          ) : (
            'Publish Post'
          )}
        </button>
      </div>
    </form>
  );
}
