'use client';

import { type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MaterialCoverDisplay } from '@/components/cover/material-cover-display';

export interface CourseCardProps {
  code: string;
  title: string;
  description?: string | null;
  image?: string | null;
  imageAlt?: string;
  category?: string | null;
  priceLabel?: string;
  /** Name of the approved tutor in charge of the course, shown as "Tutored by". */
  tutorName?: string | null;
  href: string;
  linkLabel?: string;
  /** Optional status pill rendered over the top-left of the cover image. */
  statusBadge?: ReactNode;
  /** Optional actions rendered over the bottom-right of the cover image. */
  imageActions?: ReactNode;
  /** Supplementary body content (stats, progress, instructor, etc.). */
  children?: ReactNode;
  /** Compact density for tighter grids. */
  compact?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Shared course card used across the app.
 *
 * Enforces the strict 3-role color system:
 * - Neutrals (~85%): #FFFFFF surface, #E2E8F0 border, #F1F5F9 subtle pill/bg,
 *   #0F172A primary text, #475569 secondary text, #64748B muted text.
 * - Brand Accent (~10%): #2563EB (hover #1D4ED8) for interactive links/focus.
 * - Semantic Status (~5%): passed in via statusBadge slot only.
 */
export function CourseCard({
  code,
  title,
  description,
  image,
  imageAlt,
  category,
  priceLabel,
  tutorName,
  href,
  linkLabel = 'Explore',
  statusBadge,
  imageActions,
  children,
  compact = false,
  onClick,
  className = '',
}: CourseCardProps) {
  const visiblePriceLabel =
    priceLabel && priceLabel.trim().toLowerCase() !== 'free' ? priceLabel.trim() : null;

  return (
    <article
      onClick={onClick}
      className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Compact cover banner */}
      <div className={`relative ${compact ? 'h-24' : 'h-28'} w-full shrink-0 overflow-hidden bg-muted`}>
        <MaterialCoverDisplay
          value={image}
          alt={imageAlt ?? title}
          fallbackKind="course"
          compact={compact}
          imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {statusBadge ? (
          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">{statusBadge}</div>
        ) : null}

        {imageActions ? (
          <div className="absolute right-2.5 bottom-2.5 z-10 flex items-center gap-1.5">{imageActions}</div>
        ) : null}
      </div>

      {/* Content */}
      <div className={`flex min-w-0 flex-1 flex-col ${compact ? 'p-3.5' : 'p-4'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs font-medium tracking-wide text-muted-foreground">
            {code}
          </span>
          {category ? (
            <span className="max-w-[60%] shrink-0 truncate rounded-full bg-muted px-2 py-0.5 text-[11px] leading-none font-medium text-foreground/80">
              {category}
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 line-clamp-2 text-[15px] leading-snug font-semibold text-foreground">
          {title}
        </h3>

        {tutorName ? (
          <p className="mt-1 truncate text-[11px] font-medium text-primary">Tutored by {tutorName}</p>
        ) : null}

        {description ? (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}

        {children ? <div className="mt-2.5 min-w-0">{children}</div> : null}

        {/* Pinned footer */}
        <div className="mt-auto pt-3">
          <div
            className={`flex items-center gap-2 border-t border-border pt-2.5 ${
              visiblePriceLabel ? 'justify-between' : 'justify-end'
            }`}
          >
            {visiblePriceLabel ? (
              <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                {visiblePriceLabel}
              </span>
            ) : null}
            <Link
              href={href}
              onClick={(event) => {
                if (onClick) event.stopPropagation();
              }}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {linkLabel}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
