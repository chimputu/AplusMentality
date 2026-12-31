'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';
import Link from 'next/link';

// Error boundary to prevent banner crashes from breaking the page
class BannerErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface Banner {
  id: string;
  title: string;
  message: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  imageUrl?: string | null;
  variant: 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER' | 'PROMO';
  placement: string;
  priority: number;
}

const variantStyles: Record<string, { bg: string; border: string; text: string; cta: string }> = {
  INFO: {
    bg: 'bg-blue-500',
    border: 'border-l-blue-700',
    text: 'text-white',
    cta: 'bg-white hover:bg-blue-50 text-blue-600',
  },
  SUCCESS: {
    bg: 'bg-green-50 dark:bg-success-bg',
    border: 'border-l-green-500',
    text: 'text-emerald-800 dark:text-green-200',
    cta: 'bg-green-600 hover:bg-green-700 text-white',
  },
  WARNING: {
    bg: 'bg-amber-50 dark:bg-warning-bg',
    border: 'border-l-amber-500',
    text: 'text-amber-900 dark:text-amber-200',
    cta: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  DANGER: {
    bg: 'bg-red-50 dark:bg-destructive/10',
    border: 'border-l-red-500',
    text: 'text-red-800 dark:text-red-200',
    cta: 'bg-red-600 hover:bg-red-700 text-white',
  },
  PROMO: {
    bg: 'bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/30 dark:to-pink-900/30',
    border: 'border-l-purple-500',
    text: 'text-purple-900 dark:text-purple-200',
    cta: 'bg-purple-600 hover:bg-purple-700 text-white',
  },
};

/**
 * Renders a single banner card.
 */
function BannerCard({
  banner,
  onDismiss,
}: {
  banner: Banner;
  onDismiss: (id: string) => void;
}) {
  const style = variantStyles[banner.variant] || variantStyles.INFO;
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div
      className={`${style.bg} border-l-4 ${style.border} px-4 py-3 relative flex-shrink-0`}
    >
      <div className="flex items-center justify-between gap-4">
        {/* Content */}
        <div className="flex-1 flex items-center gap-4 min-w-0">
          <div className="flex-1 min-w-0">
            <h3 className={`font-semibold text-sm ${style.text}`}>{banner.title}</h3>
            <p className={`text-sm mt-0.5 ${style.text} opacity-85`}>{banner.message}</p>
            {banner.ctaLabel && banner.ctaUrl && (
              <Link
                href={banner.ctaUrl}
                target={banner.ctaUrl.startsWith('http') ? '_blank' : undefined}
                rel={banner.ctaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                className={`inline-flex items-center gap-1 mt-2 px-3 py-1 text-xs font-medium rounded-md transition ${style.cta}`}
              >
                {banner.ctaLabel}
                {banner.ctaUrl.startsWith('http') && <ExternalLink className="w-3 h-3" />}
              </Link>
            )}
          </div>

          {/* Image (hidden on mobile) */}
          {banner.imageUrl && !imageFailed && (
            // eslint-disable-next-line @next/next/no-img-element -- external uploaded banner URL
            <img
              src={banner.imageUrl}
              alt={banner.title}
              onError={() => setImageFailed(true)}
              className="hidden md:block w-24 h-16 object-cover rounded-lg flex-shrink-0"
            />
          )}
        </div>

        {/* Dismiss button */}
        <button
          type="button"
          onClick={() => onDismiss(banner.id)}
          className={`p-1.5 rounded-full transition flex-shrink-0 ${
            banner.variant === 'INFO'
              ? 'hover:bg-white/20 text-white'
              : 'hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground'
          }`}
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function BannerCarousel({
  placement,
  institutionId,
}: {
  placement: 'HOMEPAGE' | 'DASHBOARD';
  institutionId?: string;
}) {
  return (
    <BannerErrorBoundary>
      <BannerCarouselInner placement={placement} institutionId={institutionId} />
    </BannerErrorBoundary>
  );
}

function BannerCarouselInner({
  placement,
}: {
  placement: 'HOMEPAGE' | 'DASHBOARD';
  institutionId?: string;
}) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('dismissed_banners');
        return stored ? new Set(JSON.parse(stored)) : new Set();
      } catch {
        return new Set();
      }
    }
    return new Set();
  });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/banners/active?placement=${placement}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setBanners(data.banners || []);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error('[banner-carousel] Failed to fetch banners:', error);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [placement]);

  const dismissBanner = (id: string) => {
    const newDismissed = new Set(dismissed);
    newDismissed.add(id);
    setDismissed(newDismissed);
    try {
      localStorage.setItem('dismissed_banners', JSON.stringify([...newDismissed]));
    } catch {
      // Ignore storage errors
    }
  };

  const visibleBanners = banners.filter((b) => !dismissed.has(b.id));

  if (visibleBanners.length === 0) return null;

  // Single banner: render as a static card
  if (visibleBanners.length === 1) {
    return <BannerCard banner={visibleBanners[0]} onDismiss={dismissBanner} />;
  }

  // Multiple banners: infinite CSS marquee (pauses on hover, static for reduced motion)
  const marqueeBanners = [...visibleBanners, ...visibleBanners];

  return (
    <div className="overflow-hidden whitespace-nowrap">
      <style>{`
        @keyframes banner-marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .banner-marquee-animate {
          display: inline-flex;
          animation: banner-marquee 30s linear infinite;
        }
        .banner-marquee-animate:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .banner-marquee-animate {
            animation: none;
            flex-wrap: wrap;
            white-space: normal;
          }
        }
      `}</style>
      <div className="banner-marquee-animate">
        {marqueeBanners.map((banner, index) => (
          <div key={`${banner.id}-${index}`} className="w-96 max-w-[90vw] flex-shrink-0 px-2 whitespace-normal">
            <BannerCard banner={banner} onDismiss={dismissBanner} />
          </div>
        ))}
      </div>
    </div>
  );
}
