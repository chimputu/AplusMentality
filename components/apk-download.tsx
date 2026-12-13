import { Download, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Android APK download target. The production APK is committed at
 * `public/downloads/aplus-mentality.apk` and served by Next.js with the
 * `application/vnd.android.package-archive` MIME type (see next.config.ts).
 * Set NEXT_PUBLIC_APK_DOWNLOAD_URL to host it on Cloudflare R2 / GitHub
 * Releases instead. To ship a new version, replace the committed .apk file.
 */
export const APK_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL ?? '/downloads/aplus-mentality.apk';

export const APK_FILENAME = 'A-Plus-Mentality.apk';

export function ApkDownloadButton({ className }: { className?: string }) {
  return (
    <a
      href={APK_DOWNLOAD_URL}
      download={APK_FILENAME}
      className={cn(
        'inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 font-medium text-white transition-colors hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500',
        className,
      )}
    >
      <Download className="h-5 w-5" aria-hidden="true" />
      Download Android App (.apk)
    </a>
  );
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
          Download APK → Tap to install. Android 7.0+, same secure web app.
        </p>
      </div>
      <ApkDownloadButton className="shrink-0" />
    </div>
  );
}
