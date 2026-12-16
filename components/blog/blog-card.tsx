'use client';

// Shared blog post card used on /blog and the homepage "Latest News" section.
// Minimalist light-mode design: cover image (or category gradient fallback),
// category pill overlay, title, summary, meta row, and a Read more / Source
// footer. Dates are normalized here so server components can pass Date
// objects and client components (homepage) can pass ISO strings.
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink, Newspaper } from 'lucide-react';
import { blogCategoryLabel } from '@/lib/blog';
import { cn } from '@/lib/utils';

export interface BlogCardPost {
  slug: string;
  title: string;
  summary: string;
  category: string;
  imageUrl?: string | null;
  sourceName: string;
  sourceUrl?: string | null;
  publishedAt: string | Date;
}

const CATEGORY_GRADIENTS: Record<string, string> = {
  PLATFORM_UPDATES: 'from-blue-600 to-indigo-600',
  HELSB: 'from-emerald-600 to-teal-600',
  HEA: 'from-slate-700 to-slate-900',
  UNIVERSITIES: 'from-slate-700 to-slate-900',
};

function formatDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function BlogCard({ post }: { post: BlogCardPost }) {
  const [imgBroken, setImgBroken] = useState(false);
  const showImage = Boolean(post.imageUrl) && !imgBroken;
  const gradient = CATEGORY_GRADIENTS[post.category] ?? 'from-slate-700 to-slate-900';
  const dateLabel = formatDate(post.publishedAt);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      {/* Cover image header */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {showImage ? (
          // Plain <img>: cover images may come from Cloudinary or any pasted URL host.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.imageUrl as string}
            alt={post.title}
            loading="lazy"
            onError={() => setImgBroken(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className={cn('flex h-full w-full items-center justify-center bg-gradient-to-br', gradient)}
            aria-hidden="true"
          >
            <Newspaper className="h-12 w-12 text-white/30" />
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-primary shadow-xs backdrop-blur-xs">
          {blogCategoryLabel(post.category)}
        </span>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="mb-2 line-clamp-2 text-base font-bold text-foreground">
          <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-primary dark:hover:text-blue-300">
            {post.title}
          </Link>
        </h3>
        <p className="mb-4 line-clamp-3 flex-1 text-sm text-muted-foreground dark:text-slate-300">{post.summary}</p>

        {/* slate-500 (not 400): slate-400 on white is ~2.9:1, fails WCAG AA
            for this text-xs meta line (axe serious/color-contrast). */}
        <p className="mb-3 text-xs text-muted-foreground">
          {dateLabel ? <>{dateLabel} · </> : null}
          {post.sourceName}
        </p>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
          <Link
            href={`/blog/${post.slug}`}
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary transition-colors hover:text-primary dark:text-primary dark:hover:text-blue-300"
          >
            Read more <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {post.sourceUrl ? (
            <a
              href={post.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-slate-800 dark:text-muted-foreground dark:hover:text-slate-200"
            >
              Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
