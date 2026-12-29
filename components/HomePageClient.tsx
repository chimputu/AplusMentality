'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Check, GraduationCap, Mail, MapPin, Phone } from 'lucide-react';
import { HeroSection } from '@/components/landing/HeroSection';
import { UniversityMarqueeStrip } from '@/components/landing/UniversityMarqueeStrip';
import {
  CourseCatalogSection,
  type LandingCourse,
  type SampleResourceLink,
} from '@/components/landing/CourseCatalogSection';
import { FeaturesAndVideoSection } from '@/components/landing/FeaturesAndVideoSection';
import { FaqSection } from '@/components/landing/FaqSection';
import { BecomeATutorSection } from '@/components/become-a-tutor-section';
import { Logo } from '@/components/Logo';

const HomeAIAssistantWrapperLazy = dynamic(
  () =>
    import('@/components/ai/home-ai-assistant-wrapper').then((mod) => ({
      default: mod.HomeAIAssistantWrapper,
    })),
  { ssr: false, loading: () => null },
);

export interface FeaturedTutorCard {
  id: string;
  fullName: string;
  bio: string | null;
  institutionName: string | null;
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const PLANS = [
  {
    name: 'Free materials',
    summary: 'Everything you need to start revising independently.',
    priceHeading: 'Free',
    priceSub: 'K0 · no card required',
    ctaLabel: 'Join free',
    ctaHref: '/sign-up',
    highlight: false,
    badge: null as string | null,
    features: [
      'Lecture slides, notes & past papers',
      'Open textbooks from legal sources',
      'Practice quizzes & review feedback',
    ],
  },
  {
    name: 'Individual tutoring from K150',
    summary: '1-on-1 tutoring per course, priced by workload level.',
    priceHeading: 'From K150',
    priceSub: 'Standard K150 · Heavy K200 · Very heavy K250 per course',
    ctaLabel: 'Browse tutors',
    ctaHref: '/pricing',
    highlight: true,
    badge: 'Most popular',
    features: [
      'Each tutoring session lasts up to 2 hours',
      'Online, Physical or Hybrid — same price',
      'Exact price shown & saved before you submit',
    ],
  },
  {
    name: 'Group tutoring',
    summary: 'Study with 2 or more classmates on the same course.',
    priceHeading: 'From K100',
    priceSub: 'per student per course (2+ students)',
    ctaLabel: 'View pricing',
    ctaHref: '/pricing',
    highlight: false,
    badge: null as string | null,
    features: [
      'Each tutoring session lasts up to 2 hours',
      'Online, Physical or Hybrid — same price',
      'Shared past paper & exam-prep sessions',
    ],
  },
] as const;

const HOW_TUTORING_STEPS = [
  {
    step: '1',
    title: 'Choose your course & mode',
    body: 'Start free with study materials, then pick Individual or Group (2+) tutoring — Online, Physical or Hybrid at the same price.',
  },
  {
    step: '2',
    title: 'See your exact price',
    body: 'Individual: Standard K150, Heavy K200, Very heavy K250 per course. Group: from K100 per student per course.',
  },
  {
    step: '3',
    title: 'Book up to 2 hours',
    body: 'Send your request with the price saved. Each tutoring session lasts up to 2 hours. Mobile money coming soon.',
  },
] as const;

export default function HomePageClient({
  courseJourneyCourses = [],
  sampleResource = null,
  featuredTutors = [],
  isSignedIn = false,
}: {
  courseJourneyCourses?: LandingCourse[];
  sampleResource?: SampleResourceLink | null;
  featuredTutors?: FeaturedTutorCard[];
  /**
   * Resolved on the server so this page never calls Clerk's useUser().
   * MATERIALS_E2E mode bypasses ClerkProvider (app/layout.tsx), and a
   * useUser() call there throws and 500s `/` (UI-014).
   */
  isSignedIn?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden">
      {/* 1. Slim dark top bar, 2. Header (with scroll-triggered slim sticky), 3. Blue Hero */}
      <HeroSection isSignedIn={isSignedIn} />

      {/* 4. Scrolling university SVG icon strip (original initials icons, pause on hover/focus, reduced-motion scrollable) */}
      <UniversityMarqueeStrip />

      {/* 5. Grey panel: 5 subject tabs, 3 cards per tab, Show more, Try a sample, Request a course */}
      <CourseCatalogSection courses={courseJourneyCourses} sampleResource={sampleResource} />

      {/* 6. Three alternating text & visual rows: past papers, practice assessments, tutors + YouTube video */}
      <FeaturesAndVideoSection />

      {/* 7. How tutoring works (3 short steps in one row with prices & 2-hour max) */}
      <section className="bg-background border-t border-border py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground text-center">
            How tutoring works
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_TUTORING_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-bold text-foreground">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Plans & offers (Coursera-style cards) */}
      <section
        id="plans"
        className="bg-muted/60 border-y border-border py-14 sm:py-20 scroll-mt-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Simple, transparent offers
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              Materials are free. Tutoring is priced per course, up to 2 hours per session.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-xs ${
                  plan.highlight ? 'border-primary ring-1 ring-primary/25 shadow-md' : 'border-border'
                }`}
              >
                {plan.badge && (
                  <div className="bg-slate-900 dark:bg-primary py-1.5 text-center text-xs font-semibold text-white">
                    {plan.badge}
                  </div>
                )}

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{plan.summary}</p>

                  <div className="mt-5">
                    <p className="text-3xl font-bold tracking-tight text-foreground">
                      {plan.priceHeading}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{plan.priceSub}</p>
                  </div>

                  <Link
                    href={plan.ctaHref}
                    className={`mt-5 inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      plan.highlight
                        ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
                        : 'border border-primary/50 bg-background text-primary hover:bg-primary/5'
                    }`}
                  >
                    {plan.ctaLabel}
                  </Link>

                  <div className="mt-6 border-t border-border pt-5 flex-1">
                    <ul className="space-y-2.5 text-sm text-foreground">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 text-center text-xs sm:text-sm text-muted-foreground">
            <p>
              Courses without a workload level yet:{' '}
              <span className="font-medium text-foreground">K150 to K250, confirmed before you book</span>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span>Mobile money coming soon:</span>
              <span className="inline-flex items-center gap-2">
                {[
                  { name: 'Airtel Money', src: '/payments/airtel.png' },
                  { name: 'MTN MoMo', src: '/payments/mtn.png' },
                  { name: 'Zamtel Kwacha', src: '/payments/zamtel.png' },
                ].map((provider) => (
                  <span
                    key={provider.name}
                    title={provider.name}
                    className="inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-0.5 shadow-xs"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={provider.src}
                      alt={provider.name}
                      width={28}
                      height={28}
                      className="h-full w-full object-contain"
                    />
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Meet our tutors (up to 3 approved tutors from DB; hidden if none) */}
      {featuredTutors.length > 0 && (
        <section className="bg-background py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Meet our tutors
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground">
                Approved tutors ready to support your revision.
              </p>
            </div>

            <div
              className={`mt-8 grid gap-6 ${
                featuredTutors.length === 1
                  ? 'mx-auto max-w-md grid-cols-1'
                  : featuredTutors.length === 2
                    ? 'mx-auto max-w-3xl grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {featuredTutors.slice(0, 3).map((tutor) => (
                <Link
                  key={tutor.id}
                  href={`/student/tutors/${tutor.id}`}
                  className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 hover:shadow-md transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold"
                    >
                      {tutor.fullName.trim().slice(0, 1).toUpperCase() || (
                        <GraduationCap className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-foreground truncate">
                        {tutor.fullName}
                      </h3>
                      {tutor.institutionName && (
                        <p className="text-xs text-muted-foreground truncate">
                          {tutor.institutionName}
                        </p>
                      )}
                    </div>
                  </div>
                  {tutor.bio && (
                    <p className="mt-3 text-sm text-muted-foreground line-clamp-3">
                      {tutor.bio}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. Become a Tutor banner */}
      <div id="become-a-tutor" className="scroll-mt-14">
        <BecomeATutorSection />
      </div>

      {/* 11. FAQ accordion */}
      <FaqSection />

      {/* 12. Footer (Privacy, Terms, and Refunds linked here only) */}
      <footer className="bg-slate-950 text-slate-200 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <Logo variant="dark" />
              <p className="text-sm text-slate-400 leading-relaxed">
                Structured course materials, practice assessments, and tutoring for university students in Zambia.
              </p>
              <div className="flex items-center gap-3">
                <a
                  href="mailto:kafiswegchimputu@gmail.com"
                  aria-label="Email A+ Mentality"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-slate-300 hover:border-blue-400 hover:text-white transition"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="https://wa.me/260772231300"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="A+ Mentality on WhatsApp"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-green-400 hover:border-green-400 hover:text-green-300 transition"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Platform</h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li><Link href="/courses" className="hover:text-white transition">Browse courses</Link></li>
                <li><Link href="/universities" className="hover:text-white transition">Universities</Link></li>
                <li><Link href="/search" className="hover:text-white transition">Search</Link></li>
                <li><Link href="/pricing" className="hover:text-white transition">Pricing</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Community</h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li><Link href="/blog" className="hover:text-white transition">Blog &amp; News</Link></li>
                <li><Link href="/apply-as-tutor" className="hover:text-white transition">Become a Tutor</Link></li>
                <li><Link href="/about" className="hover:text-white transition">About Us</Link></li>
                <li>
                  <a
                    href="https://chat.whatsapp.com/Jjlf7KhcJpDLwDBW7ylURp?s=cl&p=a&mlu=4&ilr=4"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition"
                  >
                    WhatsApp Community
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Help &amp; Contact</h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                  <a href="mailto:kafiswegchimputu@gmail.com" className="hover:text-white transition break-all">
                    kafiswegchimputu@gmail.com
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                  <span>+260 954 953 610</span>
                </li>
                <li className="flex items-center gap-2">
                  <WhatsAppIcon className="h-4 w-4 text-green-400 shrink-0" />
                  <a
                    href="https://wa.me/260772231300"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-400 hover:text-green-300 transition"
                  >
                    +260 772 231 300
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                  <span>Lusaka, Zambia</span>
                </li>
                <li><Link href="/docs" className="hover:text-white transition">Documentation</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 flex flex-col items-center justify-between gap-4 text-xs text-slate-400 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} A+ Mentality Zambia. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/privacy-policy" className="hover:text-white transition">Privacy Policy</Link>
              <Link href="/terms-of-service" className="hover:text-white transition">Terms of Service</Link>
              <Link href="/refund-policy" className="hover:text-white transition">Refund Policy</Link>
              <Link href="/api/health" className="hover:text-white transition">System Status</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp button */}
      <a
        href="https://wa.me/260772231300"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-6 right-20 z-50 flex items-center justify-center rounded-full bg-green-600 p-3.5 text-white shadow-xl transition hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <WhatsAppIcon className="h-6 w-6" />
      </a>

      <HomeAIAssistantWrapperLazy isSignedIn={isSignedIn} />
    </div>
  );
}