'use client';

import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Laptop,
  Share,
  Smartphone,
  Sparkles,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type PlatformKey = 'android' | 'ios' | 'desktop';

const INSTALL_STEPS: Record<
  PlatformKey,
  {
    label: string;
    subtitle: string;
    steps: Array<{ title: string; description: string }>;
  }
> = {
  android: {
    label: 'Android',
    subtitle: 'Recommended browser: Google Chrome or Microsoft Edge',
    steps: [
      {
        title: 'Scan the QR code or open the app link',
        description:
          'Point your phone camera at the QR code above and tap the link to launch A+ Mentality in Chrome.',
      },
      {
        title: 'Tap "Install App" (or the browser menu ⋮)',
        description:
          'Use the Install App button right on this page, or open Chrome’s top-right menu and select "Install app" / "Add to Home screen".',
      },
      {
        title: 'Launch from your home screen',
        description:
          'A+ Mentality installs in seconds with its rounded app icon, opens full-screen, and stays up to date automatically.',
      },
    ],
  },
  ios: {
    label: 'iPhone & iPad',
    subtitle: 'Recommended browser: Safari',
    steps: [
      {
        title: 'Open A+ Mentality in Safari',
        description:
          'Scan the QR code with your iPhone or iPad camera and choose to open the page in Safari.',
      },
      {
        title: 'Tap the Share button',
        description:
          'Tap the square-with-arrow Share icon in Safari’s bottom toolbar, then scroll down the list of actions.',
      },
      {
        title: 'Choose "Add to Home Screen"',
        description:
          'Tap "Add" in the top-right corner. The A+ Mentality icon appears right beside your other apps with full-screen launch.',
      },
    ],
  },
  desktop: {
    label: 'Desktop',
    subtitle: 'Works on Windows, macOS, Linux & Chromebooks (Chrome / Edge)',
    steps: [
      {
        title: 'Open A+ Mentality in Chrome or Edge',
        description:
          'Visit the app URL in your desktop browser and look for the install icon inside the right side of the address bar.',
      },
      {
        title: 'Click "Install" to pin it',
        description:
          'Or click the Install App button on this page to add A+ Mentality to your desktop, taskbar, or dock.',
      },
      {
        title: 'Study in a distraction-free window',
        description:
          'Open your dashboard, past papers, flashcards, and AI Study Assistant in its own dedicated app window.',
      },
    ],
  },
};

export function InstallActions({
  appUrl,
  qrDataUrl,
}: {
  appUrl: string;
  qrDataUrl: string;
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [copied, setCopied] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (standalone) {
      queueMicrotask(() => setIsInstalled(true));
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallFeedback('A+ Mentality is now installed on your device.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      const guide = document.getElementById('install-guide');
      guide?.scrollIntoView({ behavior: 'smooth' });
      setInstallFeedback(
        'Follow the quick 3-step guide below for your device browser.',
      );
      return;
    }

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setInstallFeedback('Thanks for installing A+ Mentality!');
    }
    setDeferredPrompt(null);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setInstallFeedback(`Copy this link manually: ${appUrl}`);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {isInstalled ? (
          <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-600/10 border border-emerald-500/30 px-5 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            App Installed on This Device
          </span>
        ) : (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md shadow-primary/20 transition hover:bg-primary-hover cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Install Web App
          </button>
        )}

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition hover:bg-muted cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Link Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Copy App Link
            </>
          )}
        </button>

        <a
          href={qrDataUrl}
          download="aplus-mentality-qr.png"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          Download QR PNG
        </a>
      </div>

      {installFeedback && (
        <p className="text-xs text-muted-foreground" role="status">
          {installFeedback}
        </p>
      )}
    </div>
  );
}

export function PlatformInstallGuide() {
  const [platform, setPlatform] = useState<PlatformKey>('android');
  const active = INSTALL_STEPS[platform];

  const tabs: Array<{ key: PlatformKey; icon: typeof Smartphone; label: string }> = [
    { key: 'android', icon: Smartphone, label: 'Android' },
    { key: 'ios', icon: Share, label: 'iPhone & iPad' },
    { key: 'desktop', icon: Laptop, label: 'Desktop' },
  ];

  return (
    <div id="install-guide" className="scroll-mt-24">
      <div
        role="tablist"
        aria-label="Choose your device platform"
        className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted p-1.5"
      >
        {tabs.map(({ key, icon: Icon, label }) => {
          const isActive = platform === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setPlatform(key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">
          {active.subtitle}
        </p>
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          {active.steps.map((step, index) => (
            <div
              key={step.title}
              className="rounded-xl border border-border bg-muted/40 p-5"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                {index + 1}
              </span>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
