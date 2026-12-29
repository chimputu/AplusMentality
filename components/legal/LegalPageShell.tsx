import Link from 'next/link';
import { ArrowLeft, Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from '@/components/Logo';

export interface LegalSection {
  id: string;
  title: string;
  intro?: string;
  items?: string[];
  note?: string;
}

interface LegalPageShellProps {
  activePath: '/privacy-policy' | '/terms-of-service' | '/refund-policy';
  title: string;
  subtitle: string;
  lastUpdated: string;
  intro: string[];
  sections: LegalSection[];
  callout?: {
    title: string;
    body: string;
  };
}

const LEGAL_NAV = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-of-service', label: 'Terms of Service' },
  { href: '/refund-policy', label: 'Refund Policy' },
] as const;

export function LegalPageShell({
  activePath,
  title,
  subtitle,
  lastUpdated,
  intro,
  sections,
  callout,
}: LegalPageShellProps) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Slim top header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Editorial brand header */}
      <div className="bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          {/* Policy switcher tabs */}
          <nav
            aria-label="Legal documents"
            className="mb-6 flex flex-wrap items-center gap-2"
          >
            {LEGAL_NAV.map((item) => {
              const active = item.href === activePath;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-blue-950 shadow-xs'
                      : 'border border-white/25 bg-white/10 text-blue-50 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2.5 max-w-2xl text-sm sm:text-base text-blue-100 leading-relaxed">
            {subtitle}
          </p>
          <p className="mt-4 text-xs font-medium text-blue-200">
            Last updated: {lastUpdated}
          </p>
        </div>
      </div>

      {/* Main two-column document body */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-foreground">
          <strong className="font-semibold">Draft for review:</strong> Please have this document
          reviewed before full public launch and online mobile money collection.
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Sticky Table of Contents (desktop) */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-20 rounded-2xl border border-border bg-card p-5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                On this page
              </p>
              <ol className="mt-3 space-y-2 text-sm">
                {sections.map((sec, idx) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="flex items-start gap-2.5 text-muted-foreground hover:text-primary transition"
                    >
                      <span className="font-mono text-xs text-primary/80 mt-0.5 w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="leading-snug">{sec.title}</span>
                    </a>
                  </li>
                ))}
              </ol>

              <div className="mt-6 border-t border-border pt-4 space-y-2 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Need clarification?</p>
                <a
                  href="mailto:kafiswegchimputu@gmail.com"
                  className="flex items-center gap-2 hover:text-primary transition"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">kafiswegchimputu@gmail.com</span>
                </a>
                <a
                  href="https://wa.me/260772231300"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-primary transition"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>+260 772 231 300 (WhatsApp)</span>
                </a>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Lusaka, Zambia</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Document content */}
          <div className="lg:col-span-8 space-y-6">
            {/* Summary intro */}
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs space-y-3">
              {intro.map((para, i) => (
                <p key={i} className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                  {para}
                </p>
              ))}
            </div>

            {/* Numbered sections */}
            {sections.map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-20 rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                    {section.title}
                  </h2>
                </div>

                {section.intro && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {section.intro}
                  </p>
                )}

                {section.items && section.items.length > 0 && (
                  <ul className="mt-4 space-y-2.5">
                    {section.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                        />
                        <span className="text-sm leading-relaxed text-muted-foreground">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {section.note && (
                  <p className="mt-4 rounded-xl border border-border bg-muted/60 px-4 py-3 text-xs sm:text-sm leading-relaxed text-foreground">
                    {section.note}
                  </p>
                )}
              </section>
            ))}

            {callout && (
              <div className="rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-7">
                <h2 className="text-base sm:text-lg font-semibold text-foreground">
                  {callout.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {callout.body}
                </p>
              </div>
            )}

            {/* Cross-links */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              <div className="flex flex-wrap gap-2">
                {LEGAL_NAV.filter((l) => l.href !== activePath).map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition"
                  >
                    {link.label} →
                  </Link>
                ))}
              </div>
              <Link
                href="/"
                className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
