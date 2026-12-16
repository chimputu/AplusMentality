import Link from 'next/link';
import { headers } from 'next/headers';
import { Download, Smartphone, Shield, QrCode, ChevronRight } from 'lucide-react';
import QRCode from 'qrcode';
import { APK_DOWNLOAD_URL, APK_FILENAME } from '@/components/apk-download';

export const metadata = {
  title: 'Download A+ Mentality App',
  description: 'Download the A+ Mentality Android app for offline access to your study materials.',
};

async function generateQRCode() {
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    const proto = host?.includes('localhost') ? 'http' : 'https';
    const pageUrl = host ? `${proto}://${host}/download` : 'https://aplusmentality.vercel.app/download';
    return await QRCode.toDataURL(pageUrl, {
      margin: 2,
      width: 200,
      color: { dark: '#1e40af', light: '#ffffff' },
    });
  } catch {
    return null;
  }
}

export default async function DownloadPage() {
  const qrCode = await generateQRCode();

  return (
    <div className="min-h-dvh bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center">
        <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/25">
          <Smartphone className="h-10 w-10" />
        </div>
        <h1 className="mb-4 text-4xl font-bold text-foreground md:text-5xl dark:text-white">
          Get the A+ Mentality App
        </h1>
        <p className="mx-auto mb-8 max-w-prose text-lg text-muted-foreground">
          Access your study materials, videos, and past papers offline. Install the Android app for a faster, more reliable experience.
        </p>

        <a
          href={APK_DOWNLOAD_URL}
          download={APK_FILENAME}
          className="inline-flex items-center gap-3 rounded-xl bg-primary px-8 py-4 text-lg font-semibold text-white shadow-lg shadow-primary/25 transition-colors hover:bg-primary-hover"
        >
          <Download className="h-6 w-6" />
          Download Android App (.apk)
        </a>
        <p className="mt-3 text-sm text-muted-foreground">
          Android 7.0+ • Trusted Web App
        </p>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12">
        <h2 className="mb-8 text-center text-2xl font-bold text-foreground">
          How to Install
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-info-bg text-lg font-bold text-primary dark:bg-blue-900/40 dark:text-primary">
              1
            </div>
            <h3 className="mb-2 font-semibold text-foreground">Download the APK</h3>
            <p className="text-sm text-muted-foreground">
              Tap the download button above. Your browser will save the{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs dark:bg-gray-700">A-Plus-Mentality.apk</code> file.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-info-bg text-lg font-bold text-primary dark:bg-blue-900/40 dark:text-primary">
              2
            </div>
            <h3 className="mb-2 font-semibold text-foreground">Allow Installation</h3>
            <p className="text-sm text-muted-foreground">
              Android may warn about installing from unknown sources. Tap <strong>Settings</strong>, then{' '}
              <strong>Allow</strong> to proceed.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-info-bg text-lg font-bold text-primary dark:bg-blue-900/40 dark:text-primary">
              3
            </div>
            <h3 className="mb-2 font-semibold text-foreground">Open &amp; Install</h3>
            <p className="text-sm text-muted-foreground">
              Open the downloaded file, review the permissions, and tap <strong>Install</strong>. The app will appear in your app drawer.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-border bg-white p-8 shadow-sm md:p-12 dark:border-border dark:bg-card">
          <div className="flex flex-col items-center gap-8 md:flex-row">
            <div className="flex-1">
              <div className="mb-3 inline-flex items-center gap-2 font-medium text-primary dark:text-primary">
                <QrCode className="h-5 w-5" />
                Scan to Download
              </div>
              <h2 className="mb-3 text-2xl font-bold text-foreground">Install on Your Phone</h2>
              <p className="mb-6 text-muted-foreground">
                Scanning this QR code will open the download page on your phone. Perfect for sharing with classmates.
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {["Open your phone's camera", 'Point it at the QR code', 'Tap the link that appears', 'Tap Download Android App (.apk)'].map((step) => (
                  <li key={step} className="flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-primary" />
                    {step}
                  </li>
                ))}
              </ul>
            </div>
            <div className="shrink-0">
              {qrCode ? (
                <div className="rounded-xl border border-border bg-white p-4 shadow-inner">
                  {/* QR data URL generated server-side */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrCode} alt="QR code for A+ Mentality download page" width={200} height={200} className="rounded-lg" />
                </div>
              ) : (
                <div className="flex h-[200px] w-[200px] items-center justify-center rounded-xl bg-muted dark:bg-gray-700">
                  <QrCode className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-8">
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-green-50 p-5 dark:border-success/30 dark:bg-green-900/20">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div>
            <h3 className="mb-1 font-semibold text-success dark:text-green-300">Safe &amp; Trusted</h3>
            <p className="text-sm text-success dark:text-success">
              This app is a Trusted Web App (TWA) built with Bubblewrap. It runs the same secure website you already
              use, wrapped in a native Android container. No extra permissions, no data collection beyond what the
              website already does.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 text-center">
        <Link href="/" className="inline-flex items-center gap-2 font-medium text-primary hover:underline dark:text-primary">
          ← Back to A+ Mentality
        </Link>
      </section>
    </div>
  );
}
