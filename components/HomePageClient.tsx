'use client';
import { Input } from '@/components/ui/input';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Image from 'next/image';
import { motion, type Variants } from 'motion/react';
import {
  Mail, Phone, MapPin, Send,
  Share2, Globe, AtSign, Link as LinkIcon,
  BookOpen,
  GraduationCap, Target, CheckCircle,
  Crown,
  TrendingUp, UserPlus,
  ExternalLink, ArrowRight,
} from 'lucide-react';
import { BlogCard, type BlogCardPost } from '@/components/blog/blog-card';
import { CourseJourneySection, type CourseJourneyCourse } from '@/components/course-journey-section';
import { InstitutionLogo } from '@/components/institution-logo';
import { Logo } from '@/components/Logo';
import LiquidGlassHeroDemo from '@/components/liquid-glass-hero-demo';
import { toast } from 'sonner';

// Dynamically import heavy components to reduce initial bundle and TBT
const BannerCarouselLazy = dynamic(
  () => import('@/components/banner-carousel'),
  {
    ssr: false,
    loading: () => null,
  },
);

const HomeAIAssistantWrapperLazy = dynamic(
  () => import('@/components/ai/home-ai-assistant-wrapper').then(mod => ({ default: mod.HomeAIAssistantWrapper })),
  {
    ssr: false,
    loading: () => null, // AI assistant is non-critical, no skeleton needed
  },
);

// Lazy load heavy below-the-fold components for faster initial page load
const WorldMapDemoLazy = dynamic(() => import('@/components/world-map-demo'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[240px] bg-muted rounded-2xl animate-pulse flex items-center justify-center">
      <span className="text-muted-foreground">Loading map...</span>
    </div>
  ),
});

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6 },
  },
};

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 },
  },
};


const partnerInstitutions = [
  { name: 'University of Zambia', shortName: 'UNZA', logoUrl: '/universities/University_of_Zambia.png' },
  { name: 'Copperbelt University', shortName: 'CBU', logoUrl: '/universities/Copperbelt_university.jpeg' },
  { name: 'Mulungushi University', shortName: 'MU', logoUrl: '/universities/mulungushi_university.jpeg' },
  { name: 'Kwame Nkrumah University', shortName: 'NKU', logoUrl: '/universities/Kwame_Nkhruma_University.jpeg' },
  { name: 'Chalimbana University', shortName: 'CU', logoUrl: '/universities/Chalimbana_University.jpeg' },
  { name: 'Cavendish University Zambia', shortName: 'CUZ', logoUrl: '/universities/Cavendish_University.png' },
  { name: 'Mukuba University', shortName: 'MUK', logoUrl: '/universities/Mukuba_University.png' },
];

const featureCards = [
  { title: 'Expert Tutors', description: 'Learn from qualified professionals.', image: '/photos/expertTutors.png' },
  { title: 'Lecture Slides', description: 'Comprehensive slide decks for each course.', image: 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?w=600&h=400&fit=crop' },
  { title: 'Past Exam Papers', description: 'Practice with past papers from Zambia.', image: '/photos/exampapers.png' },
  { title: 'E-Books & Notes', description: 'Curated e-books and study notes.', image: '/photos/e-book&notes.png' },
  { title: 'Video Lessons', description: 'Engaging tutorials on every topic.', image: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=600&h=400&fit=crop' },
  { title: 'Interactive Quizzes', description: 'Test your knowledge with instant feedback.', image: '/photos/quizzes.png' },
  { title: 'Mentorship & Support', description: 'One-on-one guidance from mentors.', image: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=600&h=400&fit=crop' },
  { title: 'Career Guidance', description: 'Prepare for your future with career resources.', image: '/photos/careerGuidance.png' },
];

function UniversitiesCarousel() {
  // Duplicate the array for seamless infinite loop
  const doubled = [...partnerInstitutions, ...partnerInstitutions];

  return (
    <div className="relative overflow-hidden">
      {/* Fade masks on the edges for a smooth blend */}
      <div className="absolute left-0 top-0 bottom-0 w-16 sm:w-32 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 sm:w-32 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

      {/* Infinite marquee track */}
      <div className="flex gap-4 animate-marquee">
        {doubled.map((inst, idx) => (
          <div
            key={idx}
            className="flex-shrink-0 w-[200px] sm:w-[240px]"
          >
            <div className="bg-white dark:bg-card border border-border dark:border-neutral-800 rounded-2xl p-4 text-center hover:shadow-md transition-shadow h-full flex flex-col items-center justify-center shadow-sm">
              <InstitutionLogo
                name={inst.name}
                shortName={inst.shortName}
                logoUrl={inst.logoUrl}
                size="md"
              />
              <p className="mt-3 text-sm font-semibold text-foreground leading-tight">
                {inst.name}
              </p>
              <p className="text-caption text-muted-foreground mt-1">
                Zambian Institution
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FeatureCardsMarquee() {
  // Duplicate the array for seamless infinite loop
  const doubled = [...featureCards, ...featureCards];

  return (
    <div className="relative overflow-hidden">
      {/* Infinite marquee track */}
      <div className="flex gap-6 animate-feature-marquee">
        {doubled.map((item, idx) => (
          <div
            key={idx}
            className="flex-shrink-0 w-[280px] sm:w-[320px]"
          >
            <div className="group relative rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 h-48 sm:h-56 cursor-pointer border border-transparent dark:border-neutral-800">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-200 to-blue-400">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-500"
                  sizes="(max-width: 640px) 280px, 320px"
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10" />
              </div>

              <div className="relative z-20 h-full flex flex-col justify-end p-5">
                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                <p className="text-sm text-gray-200 mt-1">{item.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HomePageClient({
  latestNews = [],
  courseJourneyCourses = [],
  isSignedIn = false,
}: {
  latestNews?: BlogCardPost[];
  courseJourneyCourses?: CourseJourneyCourse[];
  /**
   * Resolved on the server so this page never calls Clerk's useUser().
   * MATERIALS_E2E mode bypasses ClerkProvider (app/layout.tsx), and a
   * useUser() call there throws and 500s `/` (UI-014).
   */
  isSignedIn?: boolean;
}) {
  const embedOrigin = useWindowOrigin();

  // Fetch user's institutionId for homepage banners
  const [institutionId, setInstitutionId] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    fetch('/api/users/me')
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data?.user?.institutionId) return;
        setInstitutionId(data.user.institutionId);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isSignedIn]);

  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // ============================================================
  // ZAMBIA 2026 DATA — Based on HEA Gazette & University Websites
  // ============================================================

  // ============================================================
  // NEWSLETTER SUBSCRIPTION HANDLER (Brevo via API route)
  // ============================================================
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
      {/* ===== BANNERS — MUST BE FIRST so they appear above the navbar ===== */}
      <BannerCarouselLazy placement="HOMEPAGE" institutionId={isSignedIn ? institutionId : undefined} />

      {/* ===== HERO — LIQUID GLASS ===== */}
      <LiquidGlassHeroDemo isSignedIn={isSignedIn} />

      {/* ===== FOUR PILLARS ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={staggerContainer}
        className="py-10 sm:py-12 bg-card border-b border-border"
      >
        <div className="w-full px-3 sm:px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <motion.div variants={fadeInUp} className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-7 h-7 text-primary" />
              </div>
              <p className="font-bold text-foreground text-sm">Study Smarter</p>
            </motion.div>
            <motion.div variants={fadeInUp} className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-7 h-7 text-primary" />
              </div>
              <p className="font-bold text-foreground text-sm">Track Progress</p>
            </motion.div>
            <motion.div variants={fadeInUp} className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <Target className="w-7 h-7 text-primary" />
              </div>
              <p className="font-bold text-foreground text-sm">Reach Your Goals</p>
            </motion.div>
            <motion.div variants={fadeInUp} className="text-center p-4">
              <div className="w-14 h-14 bg-info-bg rounded-full flex items-center justify-center mx-auto mb-3">
                <Crown className="w-7 h-7 text-primary" />
              </div>
              <p className="font-bold text-foreground text-sm">Build an A+ Mindset</p>
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* ===== TOP ZAMBIAN UNIVERSITIES – FULL-WIDTH LOGO CARDS ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={staggerContainer}
        className="py-10 sm:py-12 bg-background"
      >
        <div className="w-full px-3 sm:px-4">
          <motion.div variants={fadeInUp} className="text-center mb-10">
            <GraduationCap className="w-12 h-12 text-primary mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Top Zambian Universities</h2>
            <p className="mt-2 text-muted-foreground">
              The leading public universities in Zambia
            </p>
          </motion.div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 max-w-page mx-auto">
            {[
              { name: 'University of Zambia', location: 'Lusaka', logo: '/unza.png', website: 'https://www.unza.zm/' },
              { name: 'Copperbelt University', location: 'Kitwe', logo: '/cbu.png', website: 'https://www.cbu.ac.zm/' },
              { name: 'Mulungushi University', location: 'Kabwe', logo: '/mulu.png', website: 'https://www.mu.ac.zm/' },
              { name: 'Kwame Nkrumah University', location: 'Kabwe', logo: '/nku.png', website: 'https://www.nkrumah.edu.zm/' },
              { name: 'Chalimbana University', location: 'Lusaka', logo: '/chau.png', website: 'https://www.chau.ac.zm/' },
            ].map((uni, idx) => (
              <motion.div key={idx} variants={fadeInUp} className="h-full">
                <a
                  href={uni.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block h-full cursor-pointer bg-card border border-border rounded-2xl overflow-hidden shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-md flex flex-col"
                >
                  <div className="relative w-full overflow-hidden bg-muted">
                    <Image
                      src={uni.logo}
                      alt={uni.name}
                      width={640}
                      height={400}
                      className="aspect-[16/10] w-full rounded-lg object-cover"
                    />
                    <ExternalLink
                      aria-hidden="true"
                      className="absolute right-2.5 top-2.5 h-4 w-4 text-white opacity-0 drop-shadow transition-opacity duration-200 group-hover:opacity-100"
                    />
                  </div>
                  <div className="p-3 sm:p-4 text-center border-t border-border">
                    <h3 className="font-bold text-foreground text-xs sm:text-sm md:text-base group-hover:text-primary transition-colors">
                      {uni.name}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{uni.location}</p>
                  </div>
                </a>
              </motion.div>
            ))}
          </div>

         
        </div>
      </motion.section>

      {/* ===== WORLD MAP — CONNECTING ZAMBIA GLOBALLY ===== */}
      <WorldMapDemoLazy />

      {/* ===== WHAT WE OFFER ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={staggerContainer}
        className="w-full py-12 bg-muted dark:bg-neutral-950 transition-colors"
      >
        <div className="w-full px-3 sm:px-4">
          <motion.div variants={fadeInUp} className="text-center mb-12">
            <Crown className="w-12 h-12 text-primary mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">What We Offer</h2>
            <p className="mt-2 text-muted-foreground max-w-prose mx-auto">
              Everything you need to succeed in your academic journey. All in one place.
            </p>
          </motion.div>

          <FeatureCardsMarquee />
        </div>
      </motion.section>

      {/* ===== OUR AIM ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={fadeInUp}
        className="py-10 sm:py-12 bg-background"
      >
        <div className="w-full px-3 sm:px-4">
          <div className="text-center mb-10">
            <Target className="w-12 h-12 text-primary mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Our Aim</h2>
            <p className="mt-2 text-muted-foreground max-w-narrow mx-auto">
              At <span className="font-semibold text-primary">A+ Mentality</span>, we believe that every Zambian student
              deserves access to high-quality education and mentorship. Our mission is to bridge the gap between
              traditional learning and modern technology by providing:
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="bg-muted rounded-xl p-6 text-center hover:shadow-lg transition border border-border">
              <CheckCircle className="w-10 h-10 text-primary mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground">Curriculum-Aligned Content</h3>
              <p className="text-muted-foreground text-sm mt-2">Handpicked videos, courses, and resources tailored to the Zambian curriculum and HEA standards.</p>
            </div>
            <div className="bg-muted rounded-xl p-6 text-center hover:shadow-lg transition border border-border">
              <CheckCircle className="w-10 h-10 text-primary mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground">Expert Mentorship</h3>
              <p className="text-muted-foreground text-sm mt-2">Learn from experienced professionals, industry leaders, and academic scholars who guide you every step of the way.</p>
            </div>
            <div className="bg-muted rounded-xl p-6 text-center hover:shadow-lg transition border border-border">
              <CheckCircle className="w-10 h-10 text-primary mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground">Community Support</h3>
              <p className="text-muted-foreground text-sm mt-2">Join a vibrant community of Zambian learners, share ideas, collaborate, and grow together.</p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ============================================================== */}
      {/* ===== COURSES BY YEAR ===== */}
      {/* ============================================================== */}
      <CourseJourneySection courses={courseJourneyCourses} />

      {/* ===== SIGN UP AS A TUTOR ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={fadeInUp}
        className="py-10 sm:py-12 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-muted dark:to-background"
      >
        <div className="w-full px-3 sm:px-4">
          <div className="bg-card rounded-2xl shadow-xl border border-border p-6 sm:p-8 md:p-12 text-center max-w-4xl mx-auto">
            <UserPlus className="w-16 h-16 text-primary mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Become a Tutor</h2>
            <p className="text-muted-foreground mt-2 max-w-prose mx-auto">
              Share your knowledge and expertise with Zambian students.
              Join our community of professional tutors and make a difference.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <div className="flex items-center gap-2 bg-muted rounded-full px-6 py-3">
                <Phone className="w-5 h-5 text-primary" />
                <span className="font-medium text-foreground">+260 954 953 610</span>
              </div>
              <a
                href="https://wa.me/260772231300"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-foreground rounded-full px-6 py-3 transition shadow-md"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                <span className="font-medium">WhatsApp</span>
              </a>
              <Link
                href="mailto:kafiswegchimputu@gmail.com"
                className="bg-primary text-primary-foreground px-6 sm:px-8 py-3 rounded-full font-medium hover:bg-primary-hover transition shadow-md inline-flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="w-5 h-5" /> Email Us
              </Link>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ===== WHY CHOOSE A+ MENTALITY ===== */}
      <section className="py-16 md:py-24 bg-muted">
        <div className="max-w-wide mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            
            {/* LEFT SIDE: Why Choose A+ Mentality */}
            <div className="space-y-8">
              <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
                Why Choose <span className="text-primary">A+ Mentality</span>?
              </h2>
              
              <ul className="space-y-6">
                <li className="flex gap-4">
                  <CheckCircle className="w-6 h-6 text-primary shrink-0" />
                  <div>
                    <strong className="text-foreground">Curriculum-Aligned Content.</strong>
                    <p className="text-muted-foreground text-sm mt-1">All materials follow the Zambian syllabus and HEA standards.</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <CheckCircle className="w-6 h-6 text-primary shrink-0" />
                  <div>
                    <strong className="text-foreground">Expert Mentors.</strong>
                    <p className="text-muted-foreground text-sm mt-1">Learn from qualified professionals who guide you every step.</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <CheckCircle className="w-6 h-6 text-primary shrink-0" />
                  <div>
                    <strong className="text-foreground">Community Support.</strong>
                    <p className="text-muted-foreground text-sm mt-1">Join a community of like-minded Zambian learners.</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <CheckCircle className="w-6 h-6 text-primary shrink-0" />
                  <div>
                    <strong className="text-foreground">Progress Tracking.</strong>
                    <p className="text-muted-foreground text-sm mt-1">See your growth in real time and stay motivated.</p>
                  </div>
                </li>
              </ul>

              <div className="flex flex-wrap gap-4 pt-4">
                <a
                  href="https://chat.whatsapp.com/Jjlf7KhcJpDLwDBW7ylURp?s=cl&p=a&mlu=4&ilr=4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-full font-medium hover:bg-primary-hover transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Join Our Community
                </a>
              </div>
            </div>

            {/* RIGHT SIDE: YouTube Video */}
            <div className="relative w-full max-w-xl mx-auto lg:mx-0">
              <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black">
                <iframe
                  className="absolute inset-0 w-full h-full"
                  src={youtubeSrcWithOrigin('https://www.youtube.com/embed/g6BtbIiJ_rc?start=6&rel=0&modestbranding=1', embedOrigin)}
                  title="A+ Student Mentality - Best Study Motivation"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ===== PARTNER INSTITUTIONS — HORIZONTAL CAROUSEL ===== */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0 }}
        variants={fadeInUp}
        className="py-10 sm:py-12 bg-muted dark:bg-neutral-950"
      >
        <div className="w-full px-3 sm:px-4">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Aligned with Zambia&apos;s University Curriculum
            </h2>
            <p className="mt-2 text-muted-foreground max-w-prose mx-auto">
              Supporting students across Zambia&apos;s leading academic institutions
            </p>
          </div>

          <UniversitiesCarousel />

          <div className="text-center mt-8">
            <Link
              href="/universities"
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground px-6 py-2.5 rounded-full font-medium transition shadow-md hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring"
            >
              View All Universities
            </Link>
          </div>
        </div>
      </motion.section>

      {/* ===== LATEST NEWS ===== */}
      {latestNews.length > 0 ? (
        <section className="border-t border-slate-200/70 bg-background py-16">
          <div className="mx-auto max-w-wide px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary uppercase dark:text-primary">Latest News</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
                  Higher Education &amp; Platform Updates
                </h2>
                <p className="mt-2 text-muted-foreground dark:text-slate-300">
                  Stay updated with HELSB, HEA, Zambian universities, and A+ Mentality releases.
                </p>
              </div>
              <Link
                href="/blog"
                className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold whitespace-nowrap text-primary transition-colors hover:text-primary dark:text-primary dark:hover:text-blue-300"
              >
                View all news <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {latestNews.map((post) => (
                <BlogCard key={post.slug} post={post} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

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
                  <Mail className="w-4 h-4 text-primary" />
                  <a href="mailto:kafiswegchimputu@gmail.com" className="inline-flex min-h-11 items-center text-neutral-400 hover:text-white transition">
                    kafiswegchimputu@gmail.com
                  </a>
                </li>
                <li className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-primary" />
                  <span className="text-neutral-400">+260 954 953 610</span>
                </li>
                <li className="flex items-center space-x-2">
                  <a
                    href="https://wa.me/260772231300"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center gap-2 text-green-400 hover:text-green-300 transition"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    +260 772 231 300 
                  </a>
                </li>
                <li className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-primary" />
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
                  className="w-full min-h-11 bg-primary text-primary-foreground px-4 py-2 rounded-full hover:bg-primary-hover transition flex items-center justify-center space-x-2"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                  ) : (
                    <>
                      <span>Subscribe</span><Send className="w-4 h-4" />
                    </>
                  )}
                </button>
                {isSubscribed && <p className="flex items-center justify-center gap-1.5 text-green-400 text-sm text-center"><CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> Subscribed successfully!</p>}
              </form>
            </div>
          </div>
          <div className="border-t border-neutral-800 mt-8 pt-8 text-center text-sm text-neutral-400">
            &copy; {new Date().getFullYear()} A+ Mentality Zambia. All rights reserved. Built for Zambian lifelong learners.
            <div className="mt-3 flex items-center justify-center gap-4">
              <Link href="/privacy-policy" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                Privacy Policy
              </Link>
              <span className="text-neutral-400">•</span>
              <Link href="/terms-of-service" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                Terms of Service
              </Link>
              <span className="text-neutral-400">•</span>
              <Link href="/api/health" className="inline-flex min-h-11 items-center text-xs text-neutral-400 hover:text-white transition">
                System Status
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* ===== KEYFRAMES ===== */}
      <style>{`
        @keyframes scrollRightToLeft {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes testimonialScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 20s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
        @keyframes featureMarquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-feature-marquee {
          animation: featureMarquee 25s linear infinite;
        }
        .animate-feature-marquee:hover {
          animation-play-state: paused;
        }
        @media (max-width: 768px) {
          .animate-marquee { animation-duration: 10s; }
          .animate-feature-marquee { animation-duration: 12s; }
        }
      `}</style>

      {/* ===== FLOATING WHATSAPP BUTTON ===== */}
      <a
        href="https://wa.me/260772231300"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-20 z-50 bg-green-500 hover:bg-green-600 text-foreground rounded-full p-4 shadow-2xl transition-all duration-300 hover:scale-110 flex items-center justify-center"
        aria-label="Chat on WhatsApp"
      >
        <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </a>

      {/* ===== AI ASSISTANT (AWS-style floating widget) — dynamically loaded ===== */}
      <HomeAIAssistantWrapperLazy isSignedIn={isSignedIn} />
    </div>
  );
}