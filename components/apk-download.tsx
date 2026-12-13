import { AlertCircle, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The Android APK is not published yet. Every former "Download (.apk)"
 * surface now renders this coming-soon pill; the single source of truth for
 * status is the /download page. When the APK ships, restore the download
 * link here (APK_DOWNLOAD_URL) and on /download together.
 */
export function ApkComingSoonPill({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-disabled="true"
      className={cn(
        'inline-flex cursor-not-allowed items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-medium text-blue-700',
        className,
      )}
    >
      <AlertCircle className="h-4 w-4" aria-hidden="true" />
      APK Coming Soon
    </span>
  );
}

/** @deprecated Kept for import compatibility — renders the coming-soon pill. */
export function ApkDownloadButton({ className }: { className?: string }) {
  return <ApkComingSoonPill className={className} />;
}

export function ApkDownloadCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center',
        className,
      )}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <Smartphone className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">A+ Mentality for Android</p>
        <p className="mt-0.5 text-sm text-slate-500">
          Native Android app in the works — Android 7.0+, same secure web app inside.
        </p>
      </div>
      <ApkComingSoonPill className="shrink-0" />
    </div>
  );
}
