'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';

export interface CourseCardProps {
  code: string;
  title: string;
  description?: string | null;
  image?: string | null;
  imageAlt?: string;
  category?: string | null;
  priceLabel?: string;
  href: string;
  linkLabel?: string;
  /** Optional status pill rendered over the top-left of the cover image. */
  statusBadge?: ReactNode;
  /** Optional actions rendered over the bottom-right of the cover image. */
  imageActions?: ReactNode;
  /** Supplementary body content (stats, progress, instructor, etc.). */
  children?: ReactNode;
  /** Compact density for 4-column grids. */
  compact?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Shared vertical course card used across the app.
 *
 * Layout: full-bleed cover image on top (4:3 = 60% of the base 4:5 card),
 * white content area with 20px padding (code + category pill, title,
 * 2-line description, optional supplementary content) and a pinned footer
 * with a plain price/access label on the left and the Explore link on the right.
 */
export function CourseCard({
  code,
  title,
  description,
  image,
  imageAlt,
  category,
  priceLabel = 'Free',
  href,
  linkLabel = 'Explore',
  statusBadge,
  imageActions,
  children,
  compact = false,
  onClick,
  className = '',
}: CourseCardProps) {
  const [imgBroken, setImgBroken] = useState(false);
  const showImage = Boolean(image) && !imgBroken;

  return (
    <article
      onClick={onClick}
      className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Full-bleed cover image — zero padding, straight bottom edge */}
      <div className={`relative ${compact ? 'aspect-[16/10]' : 'aspect-[4/3]'} w-full shrink-0 overflow-hidden bg-slate-100`}>
        {showImage ? (
          // Plain <img>: course thumbnails may come from hosts outside next/image remotePatterns.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image as string}
            alt={imageAlt ?? title}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            onError={() => setImgBroken(true)}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400"
            aria-hidden="true"
          >
            <BookOpen className="h-10 w-10" />
          </div>
        )}

        {statusBadge ? (
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">{statusBadge}</div>
        ) : null}

        {imageActions ? (
          <div className="absolute right-3 bottom-3 z-10 flex items-center gap-1.5">{imageActions}</div>
        ) : null}
      </div>

      {/* Content */}
      <div className={`flex min-w-0 flex-1 flex-col ${compact ? 'p-3.5' : 'p-5'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs font-medium tracking-wide text-[#64748B]">
            {code}
          </span>
          {category ? (
            <span className="max-w-[60%] shrink-0 truncate rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] leading-none font-medium text-[#166534]">
              {category}
            </span>
          ) : null}
        </div>

        <h3 className={`${compact ? 'mt-2 text-base' : 'mt-2.5 text-lg'} line-clamp-2 leading-snug font-bold text-[#111827]`}>
          {title}
        </h3>

        {description ? (
          <p className={`${compact ? 'mt-1 text-xs' : 'mt-1.5 text-sm'} line-clamp-2 leading-relaxed text-[#4B5563]`}>
            {description}
          </p>
        ) : null}

        {children ? <div className="mt-3 min-w-0">{children}</div> : null}

        {/* Pinned footer */}
        <div className={`mt-auto ${compact ? 'pt-3' : 'pt-5'}`}>
          <div className={`flex items-center justify-between gap-2 border-t border-[#E5E7EB] ${compact ? 'pt-2.5' : 'pt-4'}`}>
            <span className={`min-w-0 truncate ${compact ? 'text-xs' : 'text-sm'} font-medium text-[#1F2937]`}>
              {priceLabel}
            </span>
            <Link
              href={href}
              onClick={(event) => {
                if (onClick) event.stopPropagation();
              }}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-sm ${compact ? 'text-xs' : 'text-sm'} font-semibold text-[#2563EB] transition-colors hover:text-blue-700 hover:underline focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 focus-visible:outline-none`}
            >
              {linkLabel}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
