'use client';

import { useState, useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { X, Check, Settings, Cookie } from 'lucide-react';
import { ClientPortal } from '@/components/ui/portal';
import { Button } from '@/components/ui/button';

type CookieCategory = {
  id: string;
  name: string;
  description: string;
  required: boolean;
  defaultChecked: boolean;
};

const COOKIE_CATEGORIES: CookieCategory[] = [
  {
    id: 'essential',
    name: 'Essential',
    description: 'Needed for sign-in and security. Always active.',
    required: true,
    defaultChecked: true,
  },
  {
    id: 'functional',
    name: 'Functional',
    description: 'Remembers preferences like light or dark theme.',
    required: false,
    defaultChecked: false,
  },
  {
    id: 'marketing',
    name: 'Analytics',
    description: 'Helps us understand usage and improve lessons.',
    required: false,
    defaultChecked: false,
  },
];

const COOKIE_CONSENT_KEY = 'aplusmentality_cookie_consent';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function getStoredConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function storeConsent(consent: { accepted: boolean; categories: string[]; date: string }) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
  } catch {
    // Silently fail if localStorage is unavailable
  }
}

export default function CookieConsentModal() {
  const pathname = usePathname();
  const isAuthRoute =
    Boolean(pathname?.startsWith('/sign-in')) || Boolean(pathname?.startsWith('/sign-up'));
  const [showModal, setShowModal] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [categories, setCategories] = useState<CookieCategory[]>(COOKIE_CATEGORIES);

  useIsomorphicLayoutEffect(() => {
    if (!isAuthRoute && !getStoredConsent()) {
      setShowModal(true);
    } else if (isAuthRoute) {
      setShowModal(false);
    }
  }, [isAuthRoute]);

  const applyConsent = (acceptedCategories: string[]) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('cookie-consent', {
          detail: { acceptedCategories },
        })
      );
    }
  };

  const handleAcceptAll = () => {
    const allCategories = categories.map((c) => c.id);
    storeConsent({
      accepted: true,
      categories: allCategories,
      date: new Date().toISOString(),
    });
    setShowModal(false);
    applyConsent(allCategories);
  };

  const handleRejectAll = () => {
    const essentialOnly = categories.filter((c) => c.required).map((c) => c.id);
    storeConsent({
      accepted: false,
      categories: essentialOnly,
      date: new Date().toISOString(),
    });
    setShowModal(false);
    applyConsent(essentialOnly);
  };

  const handleSavePreferences = () => {
    const selected = categories.filter((c) => c.required || c.defaultChecked).map((c) => c.id);
    storeConsent({
      accepted: selected.length > categories.filter((c) => c.required).length,
      categories: selected,
      date: new Date().toISOString(),
    });
    setShowModal(false);
    applyConsent(selected);
  };

  const toggleCategory = (id: string) => {
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === id && !cat.required
          ? { ...cat, defaultChecked: !cat.defaultChecked }
          : cat
      )
    );
  };

  if (!showModal) return null;

  return (
    <ClientPortal>
      {showPreferences && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
          aria-hidden="true"
          onClick={() => setShowPreferences(false)}
        />
      )}

      <div
        className="fixed bottom-0 inset-x-0 md:bottom-5 md:left-5 md:right-auto md:w-[390px] z-[60] md:p-0"
        style={{ paddingBottom: 'max(0px, env(safe-area-inset-bottom, 0px))' }}
        role="dialog"
        aria-modal={showPreferences ? 'true' : undefined}
        aria-labelledby="cookie-consent-title"
      >
        <div className="bg-card/95 backdrop-blur-md border border-border/80 rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2.5 md:px-5 md:pt-4 md:pb-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Cookie className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="cookie-consent-title"
                  className="text-sm font-semibold text-foreground leading-tight"
                >
                  {showPreferences ? 'Cookie Preferences' : 'Manage Cookies'}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                  {showPreferences
                    ? 'Choose which optional cookies to allow.'
                    : 'Essential cookies keep you signed in. Optional ones improve lessons.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showPreferences) {
                  setShowPreferences(false);
                } else {
                  handleRejectAll();
                }
              }}
              aria-label={showPreferences ? 'Close preferences' : 'Dismiss cookie notice'}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {showPreferences ? (
            <div className="px-4 pb-4 md:px-5 md:pb-5 space-y-2.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {cat.name}
                      </span>
                      {cat.required && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Always on
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {cat.description}
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={cat.defaultChecked}
                      disabled={cat.required}
                      onChange={() => toggleCategory(cat.id)}
                      className="sr-only peer"
                      aria-label={`Toggle ${cat.name}`}
                    />
                    <span
                      className={`h-5 w-9 rounded-full transition-colors after:content-[''] after:block after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-xs after:transition-transform after:mt-0.5 after:ml-0.5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:after:translate-x-4 ${
                        cat.defaultChecked ? 'bg-primary' : 'bg-muted-foreground/30'
                      } ${cat.required ? 'opacity-70 cursor-not-allowed' : ''}`}
                    />
                  </label>
                </div>
              ))}

              <div className="flex items-center gap-2 pt-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flex-1 h-9 rounded-xl text-xs"
                  onClick={handleRejectAll}
                >
                  Reject All
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 h-9 rounded-xl text-xs"
                  onClick={handleSavePreferences}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save preferences
                </Button>
              </div>
            </div>
          ) : (
            <div className="px-4 pb-3.5 md:px-5 md:pb-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 h-9 rounded-xl text-xs font-medium"
                  onClick={handleRejectAll}
                >
                  Reject All
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flex-1 h-9 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPreferences(true)}
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Manage
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 h-9 rounded-xl text-xs font-semibold"
                  onClick={handleAcceptAll}
                >
                  Accept All
                </Button>
              </div>

              <p className="text-[11px] text-muted-foreground text-center">
                Read our{' '}
                <a
                  href="/privacy-policy"
                  className="text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="/terms-of-service"
                  className="text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Terms of Service
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </ClientPortal>
  );
}
