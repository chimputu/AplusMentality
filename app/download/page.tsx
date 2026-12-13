import Link from 'next/link';
import { Smartphone, Shield, AlertCircle, Globe, Bell, MonitorSmartphone } from 'lucide-react';
import { ApkComingSoonPill } from '@/components/apk-download';

export const metadata = {
  title: 'Download A+ Mentality App — APK Coming Soon',
  description: 'The native Android app for A+ Mentality is coming soon. Use the web app today — courses, videos, past papers and quizzes all work in your browser.',
};

/**
 * The native APK is not published yet, so this page is intentionally honest:
 * no download button, no install steps for a file that does not exist.
 * When the APK ships, swap <ApkComingSoonPill /> for the real download
 * button here (and in components/apk-download.tsx) in the same release.
 */
export default function DownloadPage() {
  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center">
        <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
          <Smartphone className="h-10 w-10" />
        </div>
        <h1 className="mb-4 text-4xl font-bold text-gray-900 md:text-5xl dark:text-white">
          Get the A+ Mentality App
        </h1>
        <p className="mx-auto mb-8 max-w-2xl text-lg text-gray-600 dark:text-gray-400">
          A native Android app is on the way — same study materials, videos and past papers, built for your phone.
          Until it launches, the web app below has everything in it.
        </p>

        <ApkComingSoonPill className="px-8 py-4 text-lg" />
        <p className="mt-3 text-sm text-gray-500">
          Android 7.0+ · Trusted Web App
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white shadow-lg shadow-blue-600/25 transition-colors hover:bg-blue-700"
          >
            <Globe className="h-5 w-5" />
            Open the Web App
          </Link>
          <Link
            href="/universities"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-6 py-3 font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-transparent dark:text-gray-200 dark:hover:bg-white/5"
          >
            Explore Universities
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-8">
        <h2 className="mb-8 text-center text-2xl font-bold text-gray-900 dark:text-white">
          While You Wait
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
              <MonitorSmartphone className="h-5 w-5" />
            </div>
            <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">Use it in your browser</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Sign in on any phone, tablet or computer — your courses, videos, past papers and quizzes are all there,
              synced to your account.
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">Add to home screen</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              In Chrome on Android, tap the browser menu and choose <strong>Add to Home screen</strong> — A+ Mentality
              installs like an app and opens full-screen.
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
              <Bell className="h-5 w-5" />
            </div>
            <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">Be first to know</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Apps announcements and new materials appear on your dashboard — check back here when the Android
              download goes live.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-8">
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-900/20">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          <div>
            <h3 className="mb-1 font-semibold text-blue-800 dark:text-blue-300">Safe &amp; Trusted</h3>
            <p className="text-sm text-blue-700 dark:text-blue-400">
              The upcoming app is a Trusted Web App built with Bubblewrap — the same secure website you already use,
              wrapped in a native Android container. No extra permissions, no data collection beyond what the website
              already does.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Only download A+ Mentality from this official page once the button above becomes a download.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Back to A+ Mentality
        </Link>
      </section>
    </div>
  );
}
