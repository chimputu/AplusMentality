import Link from 'next/link';
import { ArrowRight, Check, Mail, MessageCircle, Phone } from 'lucide-react';

const ONBOARDING_STEPS = [
  {
    number: '1',
    title: 'Sign in with a student account',
    description: 'Log in or create a regular account on A+ Mentality.',
  },
  {
    number: '2',
    title: 'Apply from your dashboard',
    description: 'Open the tutor application and select your courses.',
  },
  {
    number: '3',
    title: 'Get reviewed and verified',
    description: 'Our academic team reviews your credentials and activates your tutor badge.',
  },
] as const;

const TRUST_ITEMS = [
  'Flexible hours',
  'Verified credentials required',
  'Earn on your schedule',
] as const;

const ACTION_LINK_CLASSES =
  'group flex min-h-[50px] w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-2xs transition-all hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function BecomeATutorSection() {
  return (
    <section
      aria-labelledby="become-a-tutor-heading"
      className="bg-muted/40 border-y border-border py-16 sm:py-20"
    >
      {/* Top centered section header */}
      <div className="mx-auto max-w-3xl px-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          TUTOR WITH US
        </p>
        <h2
          id="become-a-tutor-heading"
          className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
        >
          Become a Tutor
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
          Share your knowledge and expertise with Zambian university students. Join our community
          of verified professional tutors and make a difference.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/apply-as-tutor"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Apply as a Tutor
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/for-tutors"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-6 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Benefits &amp; qualities
          </Link>
        </div>
      </div>

      {/* Main two-column card container */}
      <div className="mx-auto mt-10 max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left column: onboarding timeline */}
          <div className="flex flex-col justify-between bg-card p-6 sm:p-8 lg:col-span-6 lg:p-10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                HOW IT WORKS FOR TUTORS
              </p>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-foreground">
                Your tutor onboarding journey
              </h3>

              <ol className="relative mt-7 space-y-6">
                <span
                  aria-hidden="true"
                  className="absolute bottom-4 left-4 top-4 w-px bg-border"
                />
                {ONBOARDING_STEPS.map((step) => (
                  <li key={step.number} className="relative flex items-start gap-4">
                    <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-sm font-semibold text-foreground">
                      {step.number}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground sm:text-[15px]">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 pt-4 text-xs text-muted-foreground">
              {TRUST_ITEMS.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-primary/70"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Right column: direct application options */}
          <div className="flex flex-col justify-center bg-background/60 p-6 sm:p-8 lg:col-span-6 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              OR APPLY DIRECTLY
            </p>
            <h3 className="mt-1.5 text-xl font-bold tracking-tight text-foreground">
              Direct application options
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Prefer to connect with our tutor onboarding team directly?
            </p>

            <div className="mt-6 space-y-3">
              <a
                href="https://wa.me/260772231300?text=Hello%20A%2B%20Mentality%2C%20I%20would%20like%20to%20apply%20to%20become%20a%20tutor."
                target="_blank"
                rel="noopener noreferrer"
                className={ACTION_LINK_CLASSES}
              >
                <span className="flex items-center gap-3">
                  <MessageCircle
                    className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Apply via WhatsApp</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>

              <a
                href="mailto:kafiswegchimputu@gmail.com?subject=Tutor%20Application%20%E2%80%94%20A%2B%20Mentality"
                className={ACTION_LINK_CLASSES}
              >
                <span className="flex items-center gap-3">
                  <Mail
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Email Us</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>

              <a href="tel:+260772231300" className={ACTION_LINK_CLASSES}>
                <span className="flex items-center gap-3">
                  <Phone
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>+260 772 231 300</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>
            </div>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              <a
                href="mailto:kafiswegchimputu@gmail.com"
                className="underline-offset-2 transition-colors hover:text-foreground hover:underline"
              >
                kafiswegchimputu@gmail.com
              </a>
              {' • Mon–Fri, 08:00 – 17:00 CAT'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
