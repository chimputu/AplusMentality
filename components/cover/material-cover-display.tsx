'use client';

import { useState } from 'react';
import {
  Atom,
  BarChart3,
  BookOpen,
  Brain,
  Compass,
  Dna,
  FilePenLine,
  FileText,
  FlaskConical,
  Globe,
  GraduationCap,
  Landmark,
  Laptop,
  Library,
  Lightbulb,
  type LucideIcon,
  Microscope,
  Presentation,
  Settings,
} from 'lucide-react';
import {
  parseAvatarValue,
  parseCoverVisual,
  type CoverAvatarStyle,
  type CoverStickerKey,
} from '@/lib/cover-visual';

const EMOJI_TO_LUCIDE_ICON: Record<string, LucideIcon> = {
  '📚': Library,
  '💻': Laptop,
  '🧪': FlaskConical,
  '🧬': Dna,
  '⚛️': Atom,
  '📐': Compass,
  '🔬': Microscope,
  '📊': BarChart3,
  '📝': FilePenLine,
  '🎓': GraduationCap,
  '💡': Lightbulb,
  '🧠': Brain,
  '⚙️': Settings,
  '🌍': Globe,
  '📖': BookOpen,
  '🏛️': Landmark,
};

export type CoverFallbackKind = 'course' | 'slides' | 'paper';

export interface MaterialCoverDisplayProps {
  /** Stored thumbnail / thumbnailUrl string (URL or cover:* encoded value). */
  value?: string | null;
  alt: string;
  /** Default neutral icon when coverType is 'none' or an image fails to load. */
  fallbackKind?: CoverFallbackKind;
  /** Slightly smaller emoji/sticker/avatar sizing for compact cards. */
  compact?: boolean;
  /** Optional extra classes on the image element (e.g. hover scale). */
  imgClassName?: string;
}

const SUBTLE_GRID_STYLE = {
  backgroundImage:
    'linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)',
  backgroundSize: '20px 20px',
} as const;

export function CoverStickerSvg({
  stickerKey,
  className = 'h-16 w-16',
}: {
  stickerKey: CoverStickerKey;
  className?: string;
}) {
  switch (stickerKey) {
    case 'flask':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M24 10h16M27 10v14L14 48a4 4 0 0 0 3.5 6h29a4 4 0 0 0 3.5-6L37 24V10" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19.5 39h25l4.4 8.5a2 2 0 0 1-1.8 2.9H16.9a2 2 0 0 1-1.8-2.9L19.5 39Z" fill="#2563EB" fillOpacity="0.18" stroke="#2563EB" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="28" cy="44" r="2" fill="#2563EB" />
          <circle cx="36" cy="46" r="1.6" fill="#2563EB" />
        </svg>
      );
    case 'code':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="14" width="48" height="36" rx="6" fill="#FFFFFF" stroke="#475569" strokeWidth="2.6" />
          <path d="M25 26l-7 6 7 6M39 26l7 6-7 6" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M35 23l-6 18" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'atom':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse cx="32" cy="32" rx="22" ry="9" stroke="#475569" strokeWidth="2.4" />
          <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(60 32 32)" stroke="#475569" strokeWidth="2.4" />
          <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(-60 32 32)" stroke="#2563EB" strokeWidth="2.4" />
          <circle cx="32" cy="32" r="4.2" fill="#2563EB" />
        </svg>
      );
    case 'calculator':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="16" y="8" width="32" height="48" rx="6" fill="#FFFFFF" stroke="#475569" strokeWidth="2.6" />
          <rect x="22" y="14" width="20" height="10" rx="2" fill="#2563EB" fillOpacity="0.16" stroke="#2563EB" strokeWidth="2.2" />
          <circle cx="24" cy="32" r="2.2" fill="#475569" />
          <circle cx="32" cy="32" r="2.2" fill="#475569" />
          <circle cx="40" cy="32" r="2.2" fill="#475569" />
          <circle cx="24" cy="40" r="2.2" fill="#475569" />
          <circle cx="32" cy="40" r="2.2" fill="#475569" />
          <rect x="37.5" y="38" width="5" height="12" rx="2" fill="#2563EB" />
          <circle cx="24" cy="48" r="2.2" fill="#475569" />
          <circle cx="32" cy="48" r="2.2" fill="#475569" />
        </svg>
      );
    case 'slides':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="12" width="44" height="30" rx="4" fill="#FFFFFF" stroke="#475569" strokeWidth="2.6" />
          <path d="M18 33l8-8 6 6 10-10" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M32 42v10M22 52h20" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'exam':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="14" y="10" width="32" height="44" rx="4" fill="#FFFFFF" stroke="#475569" strokeWidth="2.6" />
          <path d="M22 22h16M22 30h16M22 38h10" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="44" cy="44" r="9" fill="#2563EB" />
          <path d="M40 44l2.7 2.8L48 41.2" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'microscope':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M24 14l10 20M28 12l8 4-9 18-8-4 9-18Z" fill="#2563EB" fillOpacity="0.16" stroke="#2563EB" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M34 30a12 12 0 0 1 8 18M16 50h32M22 40h12" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'book':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M10 16c6-2 14-2 22 4v30c-8-6-16-6-22-4V16Z" fill="#FFFFFF" stroke="#475569" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M54 16c-6-2-14-2-22 4v30c8-6 16-6 22-4V16Z" fill="#2563EB" fillOpacity="0.12" stroke="#2563EB" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function CoverAvatarBadge({
  style,
  label,
  compact = false,
}: {
  style: CoverAvatarStyle;
  label: string;
  compact?: boolean;
}) {
  const sizeClass = compact ? 'h-14 w-14 text-base' : 'h-20 w-20 text-xl';

  if (style === 'slate-solid') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100">
        <div
          className={`flex ${sizeClass} items-center justify-center rounded-2xl bg-slate-900 font-bold tracking-wider text-white shadow-xs`}
        >
          {label}
        </div>
      </div>
    );
  }
  if (style === 'slate-soft') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100">
        <div
          className={`flex ${sizeClass} items-center justify-center rounded-2xl border border-slate-200 bg-white font-bold tracking-wider text-slate-700 shadow-xs`}
        >
          {label}
        </div>
      </div>
    );
  }
  if (style === 'grid-blue') {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-blue-50/70"
        style={SUBTLE_GRID_STYLE}
      >
        <div
          className={`flex ${sizeClass} items-center justify-center rounded-2xl bg-blue-600 font-bold tracking-wider text-white shadow-xs`}
        >
          {label}
        </div>
      </div>
    );
  }
  if (style === 'diagonal-slate') {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-slate-100"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(148,163,184,0.12) 0, rgba(148,163,184,0.12) 10px, transparent 10px, transparent 20px)',
        }}
      >
        <div
          className={`flex ${sizeClass} items-center justify-center rounded-2xl border border-slate-300 bg-slate-800 font-bold tracking-wider text-white shadow-xs`}
        >
          {label}
        </div>
      </div>
    );
  }
  if (style === 'ring-blue') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100">
        <div
          className={`flex ${sizeClass} items-center justify-center rounded-full border-2 border-blue-600 bg-white font-bold tracking-wider text-blue-600 ring-4 ring-blue-100`}
        >
          {label}
        </div>
      </div>
    );
  }
  // Default: 'blue-soft'
  return (
    <div className="flex h-full w-full items-center justify-center bg-blue-50/70">
      <div
        className={`flex ${sizeClass} items-center justify-center rounded-2xl border border-blue-200 bg-white font-bold tracking-wider text-blue-600 shadow-xs`}
      >
        {label}
      </div>
    </div>
  );
}

/**
 * Shared cover renderer used on HomeClient course cards, Dashboard course cards,
 * Lecture Slide 16:9 previews, and Past Paper cards.
 * Always fills its parent container (`h-full w-full`) so grid dimensions never shift.
 */
export function MaterialCoverDisplay({
  value,
  alt,
  fallbackKind = 'course',
  compact = false,
  imgClassName = '',
}: MaterialCoverDisplayProps) {
  const visual = parseCoverVisual(value);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);

  const handleImgRef = (el: HTMLImageElement | null) => {
    if (
      el &&
      el.complete &&
      el.naturalWidth === 0 &&
      visual.coverType === 'image' &&
      visual.coverValue
    ) {
      setBrokenSrc(visual.coverValue);
    }
  };

  if (visual.coverType === 'image' && brokenSrc !== visual.coverValue) {
    return (
      // Plain <img>: cover images may be hosted outside next/image remotePatterns.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={handleImgRef}
        src={visual.coverValue}
        alt={alt}
        loading="lazy"
        onError={() => setBrokenSrc(visual.coverValue)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    );
  }

  if (visual.coverType === 'emoji') {
    const MappedIcon =
      EMOJI_TO_LUCIDE_ICON[visual.coverValue] ??
      (fallbackKind === 'slides'
        ? Presentation
        : fallbackKind === 'paper'
          ? FileText
          : BookOpen);
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-blue-50/70 text-primary/80 dark:bg-slate-900/70 dark:text-blue-400 select-none"
        style={SUBTLE_GRID_STYLE}
        aria-hidden="true"
      >
        <MappedIcon
          className={compact ? 'h-9 w-9' : 'h-11 w-11'}
          strokeWidth={1.4}
          aria-hidden="true"
        />
      </div>
    );
  }

  if (visual.coverType === 'sticker') {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-slate-100 p-4"
        aria-hidden="true"
      >
        <CoverStickerSvg
          stickerKey={visual.coverValue as CoverStickerKey}
          className={compact ? 'h-12 w-12' : 'h-16 w-16'}
        />
      </div>
    );
  }

  if (visual.coverType === 'avatar') {
    const { style, label } = parseAvatarValue(visual.coverValue);
    return <CoverAvatarBadge style={style} label={label} compact={compact} />;
  }

  const FallbackIcon =
    fallbackKind === 'slides'
      ? Presentation
      : fallbackKind === 'paper'
        ? FileText
        : BookOpen;

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400"
      aria-hidden="true"
    >
      <FallbackIcon className={compact ? 'h-7 w-7' : 'h-9 w-9'} />
    </div>
  );
}
