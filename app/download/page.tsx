import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  FileText,
  GraduationCap,
  Layers,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  WifiOff,
  Zap,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Logo } from '@/components/Logo';
import AppFooter from '@/components/AppFooter';
import { InstallActions, PlatformInstallGuide } from './DownloadAppClient';

export const metadata: Metadata = {
  title: 'Download the A+ Mentality Web App',
  description:
    'Scan the QR code to open and install A+ Mentality on Android, iPhone, iPad, or desktop. Fast, lightweight, works offline, and updates automatically — no app store required.',
};

export const revalidate = 300;

const RAW_APP_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
  'https://aplus-mentality.vercel.app';

const APP_URL = RAW_APP_URL.replace(
  'aplusmentality.vercel.app',
  'aplus-mentality.vercel.app',
);

const FEATURES = [
  {
    icon: WifiOff,
    title: 'Offline-Ready Study Mode',
    description:
      'Built as a Progressive Web App (PWA) with smart caching so your app shell and saved flashcards stay accessible even on shaky campus data.',
  },
  {
    icon: Zap,
    title: 'Lightweight & Data-Smart',
    description:
      'Skip 100+ MB app store downloads. A+ Mentality installs in seconds, takes minimal phone storage, and loads fast on Zambian mobile networks.',
  },
  {
    icon: FileText,
    title: 'Past Papers, Slides & Videos',
    description:
      'Keep organized course materials, lecture notes, past exam papers, and video tutorials inside one clean, distraction-free workspace.',
  },
  {
    icon: Bot,
    title: '24/7 AI Study Assistant',
    description:
      'Tap the top sparkle icon anytime to break down difficult topics, generate practice questions, and revise smarter right from your phone.',
  },
  {
    icon: Layers,
    title: 'Flashcards & Streak Tracking',
    description:
      'Turn missed quiz questions into flashcards, review on the go, and track your weekly study streak from your home screen.',
  },
  {
    icon: RefreshCw,
    title: 'Instant Automatic Updates',
    description:
      'Every new feature, past paper, and improvement lands automatically the next time you open the app — never wait on store updates.',
  },
];

const COMPARISON_ROWS = [
  {
    metric: 'Download Size',
    webApp: 'Instant (< 1 MB initial shell)',
    traditional: '80 – 250 MB app store download',
  },
  {
    metric: 'Phone Storage Used',
    webApp: 'Minimal — safe for any smartphone',
    traditional: 'Heavy cache & frequent bloat',
  },
  {
    metric: 'Updates & New Features',
    webApp: 'Automatic every time you open',
    traditional: 'Manual store downloads required',
  },
  {
    metric: 'Device Compatibility',
    webApp: 'Android, iPhone, iPad, Windows & Mac',
    traditional: 'Separate app builds per platform',
  },
  {
    metric: 'Cost to Install',
    webApp: 'Free forever — no store account needed',
    traditional: 'Requires Play Store / Apple ID',
  },
];

const FAQS = [
  {
    question: 'Do I need the Google Play Store or Apple App Store?',
    answer:
      'No. A+ Mentality is a secure Progressive Web App (PWA). Scanning the QR code installs it directly from your browser onto your home screen in seconds.',
  },
  {
    question: 'Is it safe to install from my browser?',
    answer:
      'Yes. It runs strictly over encrypted HTTPS, uses the same modern security protections as leading learning platforms, and never asks for invasive phone permissions.',
  },
  {
    question: 'Does it work when my internet connection drops?',
    answer:
      'Yes. The app shell and saved flashcards stay cached for offline access, and everything reconnects smoothly once you are back online.',
  },
  {
    question: 'Can student leaders share this QR code on campus?',
    answer:
      'Absolutely. Use the "Download QR PNG" button above to save a high-resolution QR code for lecture halls, notice boards, orientation packs, and WhatsApp groups.',
  },
];

export default async function DownloadPage() {
  const [qrDataUrl, counts] = await Promise.all([
    QRCode.toDataURL(APP_URL, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }),
    Promise.all([
      prisma.university.count({ where: { isActive: true, archivedAt: null } }),
      prisma.course.count({ where: { isPublished: true } }),
    ]).catch(() => [6, 0] as const),
  ]);

  const [universityCount, courseCount] = counts;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <div className="h-5 w-px bg-border hidden sm:block" />
            <Link href="/" aria-label="A+ Mentality home">
              <Logo />
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/sign-in"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover transition"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero + QR Code */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-blue-50 via-background to-indigo-50/60 dark:from-slate-900 dark:via-background dark:to-blue-950/30">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  Official Progressive Web App (PWA)
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl leading-tight">
                  Take A+ Mentality{' '}
                  <span className="text-primary">Everywhere You Study</span>
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Scan the QR code with your phone camera to open and install
                  the A+ Mentality web app directly onto your home screen. No
                  heavy downloads, no app store delays — just instant access to
                  your university courses, past papers, flashcards, tutors, and
                  AI Study Assistant.
                </p>

                <InstallActions appUrl={APP_URL} qrDataUrl={qrDataUrl} />

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    HTTPS Secured
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                    Android, iOS &amp; Desktop
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    Auto-Updating
                  </span>
                </div>
              </div>

              {/* Scannable QR Card */}
              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl">
                  <div className="flex items-center gap-3 mb-5">
                    <Image
                      src="/icons/icon-192x192.png"
                      alt="A+ Mentality app icon"
                      width={48}
                      height={48}
                      className="rounded-xl shadow-sm"
                    />
                    <div>
                      <p className="text-base font-bold text-foreground">
                        A+ Mentality
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Scan to launch &amp; install
                      </p>
                    </div>
                  </div>

                  {/* White backing ensures effortless scanning in light & dark mode */}
                  <div className="mx-auto flex items-center justify-center rounded-2xl bg-white p-4 shadow-inner border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt="QR code to open the A+ Mentality web app"
                      width={240}
                      height={240}
                      className="h-56 w-56 sm:h-60 sm:w-60 object-contain"
                    />
                  </div>

                  <p className="mt-4 text-center text-xs font-medium text-muted-foreground break-all">
                    {APP_URL}
                  </p>
                  <p className="mt-1 text-center text-[11px] text-muted-foreground">
                    Point your phone camera at the code above to open instantly.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Key Facts Strip */}
        <section className="border-b border-border bg-card">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              <div className="rounded-2xl border border-border bg-muted/40 p-5 text-center">
                <p className="text-2xl font-extrabold text-primary sm:text-3xl">
                  0 MB
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                  App Store Download
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-muted/40 p-5 text-center">
                <p className="text-2xl font-extrabold text-primary sm:text-3xl">
                  {universityCount}
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                  Active Universities
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-muted/40 p-5 text-center">
                <p className="text-2xl font-extrabold text-primary sm:text-3xl">
                  {courseCount > 0 ? `${courseCount}+` : 'Growing'}
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                  Published Courses
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-muted/40 p-5 text-center">
                <p className="text-2xl font-extrabold text-primary sm:text-3xl">
                  24/7
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                  AI Study &amp; Offline Ready
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Step-by-Step Installation Guide */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Install in Under 15 Seconds
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Pick your device below for exact instructions to add A+ Mentality
              to your home screen or desktop.
            </p>
          </div>
          <PlatformInstallGuide />
        </section>

        {/* Why Students Love the Web App */}
        <section className="border-y border-border bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Built for Real University Life in Zambia
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Every detail is engineered for speed, low data usage, and
                focused exam preparation — from lecture halls to late-night
                revision.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/40"
                >
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison Table */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Web App vs. Traditional App Store
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Get the full native app experience without sacrificing storage,
              mobile data, or update speed.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/60">
                <tr>
                  <th className="px-5 py-4 font-semibold text-foreground">
                    Feature
                  </th>
                  <th className="px-5 py-4 font-semibold text-primary">
                    A+ Mentality Web App
                  </th>
                  <th className="px-5 py-4 font-semibold text-muted-foreground">
                    Traditional App Store App
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.metric}>
                    <td className="px-5 py-4 font-medium text-foreground">
                      {row.metric}
                    </td>
                    <td className="px-5 py-4 text-foreground">
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2
                          className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                        {row.webApp}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {row.traditional}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-border bg-muted/30">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl text-center mb-10">
              Frequently Asked Questions
            </h2>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {FAQS.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm"
                >
                  <h3 className="text-base font-semibold text-foreground">
                    {faq.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary to-indigo-600 p-8 text-center text-white shadow-xl sm:p-12">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 mb-4">
              <GraduationCap className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Ready to Upgrade Your Study Routine?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-blue-100 sm:text-base">
              Create your free student account in under a minute and carry your
              entire university toolkit in your pocket.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/sign-up"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-primary shadow-sm transition hover:bg-blue-50"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Browse Courses
              </Link>
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
