'use client';
import { Input } from '@/components/ui/input';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Mail, Phone, MapPin, Send,
  Share2, Globe, AtSign, Link as LinkIcon,
  BookOpen,
  GraduationCap, Target, CheckCircle,
  Crown,
  TrendingUp,
  Play,
  ArrowRight,
} from 'lucide-react';
import { BecomeATutorSection } from '@/components/become-a-tutor-section';
import { CourseJourneySection, type CourseJourneyCourse } from '@/components/course-journey-section';
import { Logo } from '@/components/Logo';
import { FestiveHolidayBanner } from '@/components/festive-holiday-banner';
import LiquidGlassHeroDemo from '@/components/liquid-glass-hero-demo';
import { toast } from 'sonner';

const HomeAIAssistantWrapperLazy = dynamic(
  () => import('@/components/ai/home-ai-assistant-wrapper').then((mod) => ({ default: mod.HomeAIAssistantWrapper })),
  {
    ssr: false,
    loading: () => null,
  },
);

const YOUTUBE_VIDEO_ID = 'g6BtbIiJ_rc';
const YOUTUBE_EMBED_BASE = `https://www.youtube.com/embed/${YOUTUBE_VIDEO_ID}?start=6&rel=0&modestbranding=1&playsinline=1&autoplay=1`;
const YOUTUBE_THUMBNAIL = `https://i.ytimg.com/vi/${YOUTUBE_VIDEO_ID}/hqdefault.jpg`;

const ZAMBIAN_UNIVERSITIES = [
  'University of Zambia',
  'Copperbelt University',
  'Mulungushi University',
  'Kwame Nkrumah University',
  'Chalimbana University',
  'Cavendish University Zambia',
  'Mukuba University',
] as const;

const PLATFORM_HIGHLIGHTS = [
  {
    title: 'Structured Slides & Videos',
    description: 'Follow courses week by week with organised lecture slides, notes, and video lessons.',
  },
  {
    title: 'Past Papers & Assessments',
    description: 'Practise with past exam papers, quizzes, tests, and assignments in one place.',
  },
  {
    title: 'Free Materials, Optional Tutoring',
    description: 'Access study materials for free, and book 1-on-1 tutoring whenever you need extra help.',
  },
  {
    title: 'Progress Tracking & Community',
    description: 'Monitor your progress and learn alongside fellow students across Zambia.',
  },
] as const;

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/**
 * Click-to-load YouTube facade so the video iframe and scripts load only when requested.
 */
function LazyYouTubeEmbed({ embedOrigin }: { embedOrigin: string }) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black">
        <iframe
          className="absolute inset-0 w-full h-full"
          src={youtubeSrcWithOrigin(YOUTUBE_EMBED_BASE, embedOrigin)}
          title="A+ Student Mentality - Best Study Motivation"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      aria-label="Play video: A+ Student Mentality - Best Study Motivation"
      className="group relative block w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-br from-[#070b14] via-[#0f1f3d] to-[#070b14] border border-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center opacity-85 transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105 group-hover:opacity-100"
        style={{ backgroundImage: `url(${YOUTUBE_THUMBNAIL})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/10 transition-colors group-hover:bg-black/20 flex flex-col items-center justify-center gap-3 p-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform duration-200 motion-reduce:transition-none group-hover:scale-110">
          <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
        </span>
        <span className="rounded-full bg-black/65 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
          Watch video · A+ Student Mentality
        </span>
      </div>
    </button>
  );
}

export default function HomePageClient({
  courseJourneyCourses = [],
  isSignedIn = false,
}: {
  courseJourneyCourses?: CourseJourneyCourse[];
  /**
   * Resolved on the server so this page never calls Clerk's useUser().
   * MATERIALS_E2E mode bypasses ClerkProvider (app/layout.tsx), and a
   * useUser() call there throws and 500s `/` (UI-014).
   */
  isSignedIn?: boolean;
}) {
  const embedOrigin = useWindowOrigin();

  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);

    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (response.ok && data.success) {
        setIsSubscribed(true);
        setEmail('');
        setTimeout(() => setIsSubscribed(false), 5000);
      } else {
        toast.error(data.error || 'Something went wrong. Please try again later.');
      }
    } catch (error) {
      console.error('Failed to subscribe:', error);
      toast.error('Something went wrong. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-muted overflow-x-hidden">
      {/* ===== HOLIDAY BANNER (auto-hides after 1 January 2027) ===== */}
      <FestiveHolidayBanner variant="public" />

      {/* ===== HERO — LIQUID GLASS ===== */}
      <LiquidGlassHeroDemo isSignedIn={isSignedIn} />

      {/* ===== FOUR PILLARS ===== */}
      <section className="py-10 sm:py-12 bg-card border-b border-border">
        <div className="w-full px-3 sm:px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <div className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-7 h-7 text-primary" aria-hidden="true" />
              </div>
              <p className="font-bold text-foreground text-sm">Study Smarter</p>
            </div>
            <div className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-7 h-7 text-primary" aria-hidden="true" />
              </div>
              <p className="font-bold text-foreground text-sm">Track Progress</p>
            </div>
            <div className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <Target className="w-7 h-7 text-primary" aria-hidden="true" />
              </div>
              <p className="font-bold text-foreground text-sm">Reach Your Goals</p>
            </div>
            <div className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <Crown className="w-7 h-7 text-primary" aria-hidden="true" />
              </div>
              <p className="font-bold text-foreground text-sm">Build an A+ Mindset</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== MERGED: WHAT WE OFFER, OUR AIM & WHY CHOOSE A+ MENTALITY (WITH VIDEO) ===== */}
      <section
        id="features"
        className="py-12 sm:py-16 lg:py-20 bg-background scroll-mt-16"
      >
        <div className="max-w-wide mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
                  Why Choose <span className="text-primary">A+ Mentality</span>?
                </h2>
                <p className="mt-3 text-sm sm:text-base text-muted-foreground max-w-prose">
                  Everything you need to study effectively—from organised course materials and
                  practice assessments to optional 1-on-1 tutoring.
                </p>
              </div>

              <ul className="space-y-4">
                {PLATFORM_HIGHLIGHTS.map((item) => (
                  <li key={item.title} className="flex gap-3">
                    <CheckCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <strong className="text-foreground text-sm sm:text-base">{item.title}</strong>
                      <p className="text-muted-foreground text-sm mt-0.5">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="https://chat.whatsapp.com/Jjlf7KhcJpDLwDBW7ylURp?s=cl&p=a&mlu=4&ilr=4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  Join Our Community
                </a>
              </div>
            </div>

            <div className="w-full max-w-xl mx-auto lg:mx-0">
              <LazyYouTubeEmbed embedOrigin={embedOrigin} />
            </div>
          </div>
        </div>
      </section>

      {/* ===== COURSES BY YEAR ===== */}
      <CourseJourneySection courses={courseJourneyCourses} />

      {/* ===== SIGN UP AS A TUTOR ===== */}
      <BecomeATutorSection />

      {/* ===== MERGED: ZAMBIAN UNIVERSITIES (NAMES ONLY, NO LOGOS OR PARTNERSHIP CLAIMS) ===== */}
      <section className="py-12 sm:py-16 bg-muted border-t border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <GraduationCap className="w-10 h-10 text-primary mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Zambian Universities Covered
          </h2>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-prose mx-auto">
            Independent study resources and practice tools built for students studying at
            institutions across Zambia.
          </p>

          <ul
            aria-label="Zambian universities"
            className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
          >
            {ZAMBIAN_UNIVERSITIES.map((name) => (
              <li
                key={name}
                className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-xs"
              >
                {name}
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <Link
              href="/universities"
              className="inline-flex min-h-11 items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium transition shadow-sm hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              View All Universities
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ===== MOBILE MONEY NOTICE (NEAR FOOTER) ===== */}
      <div className="border-t border-border bg-card px-4 py-4 text-center">
        <p className="text-sm font-medium text-muted-foreground">
          Mobile money coming soon: Airtel, MTN and Zamtel.
        </p>
      </div>

      {/* ===== FOOTER ===== */}
      <footer className="bg-neutral-950 text-white">
        <div className="w-full px-3 sm:px-4 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <Logo variant="dark" />
              <p className="mt-4 text-sm text-neutral-400">
                Academic learning platform offering curated course materials, assessments, and verified tutoring.
              </p>
              <div className="mt-4 flex space-x-4">
                <a href="#" className="inline-flex min-h-11 min-w-11 items-center justify-center text-neutral-400 hover:text-primary transition" aria-label="Share"><Share2 className="w-5 h-5" /></a>
                <a href="#" className="inline-flex min-h-11 min-w-11 items-center justify-center text-neutral-400 hover:text-primary transition" aria-label="Website"><Globe className="w-5 h-5" /></a>
                <a href="#" className="inline-flex min-h-11 min-w-11 items-center justify-center text-neutral-400 hover:text-primary transition" aria-label="Email"><AtSign className="w-5 h-5" /></a>
                <a href="#" className="inline-flex min-h-11 min-w-11 items-center justify-center text-neutral-400 hover:text-primary transition" aria-label="Link"><LinkIcon className="w-5 h-5" /></a>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm">
                <li><Link href="/about" className="inline-flex min-h-11 items-center text-neutral-400 hover:text-white transition">About Us</Link></li>
                <li><Link href="/about#contact" className="inline-flex min-h-11 items-center text-neutral-400 hover:text-white transition">Contact</Link></li>
                <li><Link href="/blog" className="inline-flex min-h-11 items-center text-neutral-400 hover:text-white transition">Blog &amp; News</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Contact</h4>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center space-x-2">
                  <Mail className="w-4 h-4 text-primary" aria-hidden="true" />
                  <a href="mailto:kafiswegchimputu@gmail.com" className="inline-flex min-h-11 items-center text-neutral-400 hover:text-white transition">
                    kafiswegchimputu@gmail.com
                  </a>
                </li>
                <li className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span className="text-neutral-400">+260 954 953 610</span>
                </li>
                <li className="flex items-center space-x-2">
                  <a
                    href="https://wa.me/260772231300"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center gap-2 text-green-400 hover:text-green-300 transition"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                    +260 772 231 300
                  </a>
                </li>
                <li className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span className="text-neutral-400">Lusaka, Zambia</span>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Subscribe to Our Newsletter</h4>
              <form onSubmit={handleSubscribe} className="space-y-3">
                <div>
                  <label htmlFor="newsletter-email" className="sr-only">Email address</label>
                  <Input className="w-full min-h-11 text-white placeholder-gray-500" id="newsletter-email" type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-11 bg-primary text-primary-foreground px-4 py-2 rounded-full hover:bg-primary-hover transition flex items-center justify-center space-x-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                  ) : (
                    <>
                      <span>Subscribe</span><Send className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
                {isSubscribed && (
                  <p className="flex items-center justify-center gap-1.5 text-green-400 text-sm text-center">
                    <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> Subscribed successfully!
                  </p>
                )}
              </form>
            </div>
          </div>
          <div className="border-t border-neutral-800 mt-8 pt-8 text-center text-sm text-neutral-400">
            &copy; {new Date().getFullYear()} A+ Mentality Zambia. All rights reserved. Built for Zambian lifelong learners.
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
              <Link href="/privacy-policy" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                Privacy Policy
              </Link>
              <span className="text-neutral-400" aria-hidden="true">•</span>
              <Link href="/terms-of-service" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                Terms of Service
              </Link>
              <span className="text-neutral-400" aria-hidden="true">•</span>
              <Link href="/api/health" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                System Status
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* ===== FLOATING WHATSAPP BUTTON ===== */}
      <a
        href="https://wa.me/260772231300"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-20 z-50 bg-green-600 hover:bg-green-700 text-white rounded-full p-4 shadow-2xl transition-all duration-300 motion-reduce:transition-none hover:scale-110 motion-reduce:hover:scale-100 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label="Chat on WhatsApp"
      >
        <WhatsAppIcon className="w-7 h-7" />
      </a>

      {/* ===== AI ASSISTANT (floating widget) — dynamically loaded ===== */}
      <HomeAIAssistantWrapperLazy isSignedIn={isSignedIn} />
    </div>
  );
}