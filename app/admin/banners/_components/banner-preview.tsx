'use client';

interface BannerPreviewProps {
  title: string;
  message: string;
  ctaLabel: string;
  imageUrl: string;
  variant: 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER' | 'PROMO';
  placement: 'HOMEPAGE' | 'DASHBOARD' | 'BOTH';
  scope: 'GLOBAL' | 'ALL' | 'SPECIFIC';
  institutionIds: string[];
  isActive: boolean;
  priority: number;
}

const variantStyles: Record<string, { bg: string; border: string; text: string; cta: string }> = {
  INFO: {
    bg: 'bg-primary-light dark:bg-info-bg',
    border: 'border-l-blue-500',
    text: 'text-primary dark:text-blue-200',
    cta: 'bg-primary text-white',
  },
  SUCCESS: {
    bg: 'bg-green-50 dark:bg-success-bg',
    border: 'border-l-green-500',
    text: 'text-emerald-800 dark:text-green-200',
    cta: 'bg-green-600 text-white',
  },
  WARNING: {
    bg: 'bg-amber-50 dark:bg-warning-bg',
    border: 'border-l-amber-500',
    text: 'text-amber-900 dark:text-amber-200',
    cta: 'bg-amber-600 text-white',
  },
  DANGER: {
    bg: 'bg-red-50 dark:bg-destructive/10',
    border: 'border-l-red-500',
    text: 'text-red-800 dark:text-red-200',
    cta: 'bg-red-600 text-white',
  },
  PROMO: {
    bg: 'bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/30 dark:to-pink-900/30',
    border: 'border-l-purple-500',
    text: 'text-purple-900 dark:text-purple-200',
    cta: 'bg-purple-600 text-white',
  },
};

export default function BannerPreview({
  title,
  message,
  ctaLabel,
  imageUrl,
  variant,
  placement,
  scope,
  institutionIds,
  isActive,
  priority,
}: BannerPreviewProps) {
  const style = variantStyles[variant] || variantStyles.INFO;

  const getScopeLabel = () => {
    if (scope === 'GLOBAL') return 'Everyone (including logged-out visitors)';
    if (scope === 'ALL') return 'All universities (logged-in users only)';
    if (institutionIds.length > 0) {
      return `${institutionIds.length} selected ${institutionIds.length === 1 ? 'university' : 'universities'} (dashboard only)`;
    }
    return 'No universities selected';
  };

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Live Preview
      </h3>
      <div
        className={`${style.bg} border-l-4 ${style.border} px-4 py-3 rounded-lg`}
      >
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h4 className={`font-semibold text-sm ${style.text}`}>
              {title || 'Banner Title'}
            </h4>
            <p className={`text-sm mt-1 ${style.text} opacity-85`}>
              {message || 'Banner message will appear here...'}
            </p>
            {ctaLabel && (
              <span
                className={`inline-flex items-center mt-2 px-3 py-1 text-xs font-medium rounded-md ${style.cta}`}
              >
                {ctaLabel}
              </span>
            )}
          </div>
          {imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary banner upload URL
            <img
              src={imageUrl}
              alt="Preview"
              className="hidden sm:block w-20 h-14 object-cover rounded-lg flex-shrink-0"
            />
          )}
        </div>
      </div>
      <div className="text-xs text-muted-foreground space-y-1">
        <p>Placement: {placement === 'HOMEPAGE' ? 'Homepage' : placement === 'DASHBOARD' ? 'Dashboard' : 'Both'}</p>
        <p>Priority: {priority}</p>
        <p>Status: {isActive ? 'Active' : 'Inactive'}</p>
        <p className="font-medium text-foreground">
          Will appear to: {getScopeLabel()}
        </p>
      </div>
    </div>
  );
}
