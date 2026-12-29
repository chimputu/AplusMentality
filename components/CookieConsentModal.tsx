'use client';

import { useState, useEffect, useLayoutEffect } from 'react';
import { X, Check, Shield, Settings, Cookie } from 'lucide-react';
import { ClientPortal } from '@/components/ui/portal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
    name: 'Essential Cookies',
    description: 'Required for the app to function (authentication, security). Cannot be disabled.',
    required: true,
    defaultChecked: true,
  },
  {
    id: 'functional',
    name: 'Functional Cookies',
    description: 'Remember your preferences like theme, language, and display settings.',
    required: false,
    defaultChecked: false,
  },
  {
    id: 'marketing',
    name: 'Marketing Cookies',
    description: 'Used to deliver relevant advertisements and track campaign effectiveness.',
    required: false,
    defaultChecked: false,
  },
];

const COOKIE_CONSENT_KEY = 'aplusmentality_cookie_consent';

// Run before paint on the client (no flicker for returning visitors) without
// the SSR useLayoutEffect warning. Consent is read synchronously from
// localStorage on mount and written synchronously on click — no timers,
// no entrance/exit animation delays.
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
  const [showModal, setShowModal] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [categories, setCategories] = useState<CookieCategory[]>(COOKIE_CATEGORIES);

  useIsomorphicLayoutEffect(() => {
    if (!getStoredConsent()) {
      setShowModal(true);
    }
  }, []);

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

  const applyConsent = (acceptedCategories: string[]) => {
    // Dispatch a custom event so other parts of the app can react
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('cookie-consent', {
          detail: { acceptedCategories },
        })
      );
    }
  };

  if (!showModal) return null;

  return (
    <ClientPortal>
      {/* Only render a modal scrim when expanded preferences dialog is open (no full-screen blur over pages) */}
      {showPreferences && (
        <div
          className="fixed inset-0 bg-black/50 z-40"
          aria-hidden="true"
        />
      )}

      {/* Modal */}
      <div
        className="fixed bottom-0 right-0 left-0 md:bottom-4 md:right-4 md:left-auto md:w-[460px] z-50 p-3 sm:p-4 md:p-0"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
        role="dialog"
        aria-modal={showPreferences ? 'true' : undefined}
        aria-labelledby="cookie-consent-title"
      >
        <div className="bg-card rounded-t-2xl md:rounded-panel shadow-popover border border-border max-h-[80dvh] overflow-y-auto">
          {/* Header */}
          <div
            className={`flex items-start justify-between ${
              showPreferences ? 'p-6 pb-4' : 'px-4 pt-3 pb-2 md:p-6 md:pb-4'
            }`}
          >
            <div className="flex items-center gap-2.5 md:gap-3">
              <div
                className={`${
                  showPreferences ? 'w-10 h-10' : 'w-8 h-8 md:w-10 md:h-10'
                } bg-info-bg rounded-card flex items-center justify-center flex-shrink-0`}
              >
                <Cookie className={`${showPreferences ? 'w-5 h-5' : 'w-4 h-4 md:w-5 md:h-5'} text-primary`} />
              </div>
              <div>
                <h2
                  id="cookie-consent-title"
                  className={`${
                    showPreferences ? 'text-lg' : 'text-sm md:text-lg'
                  } font-semibold text-foreground`}
                >
                  {showPreferences ? 'Cookie Preferences' : 'Manage Cookies'}
                </h2>
                <p
                  className={`${
                    showPreferences ? 'text-sm' : 'text-xs md:text-sm'
                  } text-muted-foreground`}
                >
                  {showPreferences
                    ? 'Choose which cookies to allow'
                    : 'We use essential & analytics cookies.'}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                if (showPreferences) {
                  setShowPreferences(false);
                } else {
                  handleRejectAll();
                }
              }}
              className="shrink-0 rounded-full h-8 w-8 md:h-9 md:w-9"
              aria-label={showPreferences ? 'Close preferences' : 'Dismiss cookie notice'}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {showPreferences ? (
            /* Preferences Panel */
            <div className="px-6 pb-4 space-y-4">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-start justify-between gap-4 p-4 rounded-card bg-muted"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-foreground">
                        {cat.name}
                      </span>
                      {cat.required && (
                        <Badge variant="destructive" className="px-1.5 uppercase tracking-wider">
                          Required
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {cat.description}
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 mt-1">
                    <input
                      type="checkbox"
                      checked={cat.defaultChecked}
                      disabled={cat.required}
                      onChange={() => toggleCategory(cat.id)}
                      className="sr-only peer"
                      aria-label={`Toggle ${cat.name}`}
                    />
                    <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30 rounded-full peer  peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-border peer-checked:bg-primary" />
                  </label>
                </div>
              ))}

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="secondary" className="flex-1" onClick={handleRejectAll}>
                  Reject All
                </Button>
                <Button type="button" variant="secondary" className="flex-1" onClick={handleAcceptAll}>
                  Accept All
                </Button>
                <Button type="button" className="flex-1" onClick={handleSavePreferences}>
                  <Check />
                  Save
                </Button>
              </div>
            </div>
          ) : (
            /* Main Cookie Notice — slim bar on mobile, card on desktop */
            <div className="px-4 pb-3 space-y-2.5 md:px-6 md:pb-6 md:space-y-4">
              <div className="hidden md:flex items-start gap-3 p-4 rounded-card bg-primary-light">
                <Shield className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-sm text-primary">
                  We use essential cookies to keep your account secure and analytics cookies to
                  understand how our platform is used. You can manage your preferences at any time.
                </p>
              </div>

              <div className="flex flex-row gap-2 md:gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1 h-9 text-xs md:h-10 md:text-sm"
                  onClick={handleRejectAll}
                >
                  Reject All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 h-9 text-xs md:h-10 md:text-sm"
                  onClick={() => setShowPreferences(true)}
                >
                  <Settings className="hidden sm:inline h-3.5 w-3.5" />
                  Manage
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 h-9 text-xs md:h-10 md:text-sm"
                  onClick={handleAcceptAll}
                >
                  <Check className="hidden sm:inline h-3.5 w-3.5" />
                  Accept All
                </Button>
              </div>

              <p className="text-[11px] md:text-xs text-muted-foreground text-center">
                By accepting, you agree to our{' '}
                <a
                  href="/privacy-policy"
                  className="text-primary underline underline-offset-2 hover:underline"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="/terms-of-service"
                  className="text-primary underline underline-offset-2 hover:underline"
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
