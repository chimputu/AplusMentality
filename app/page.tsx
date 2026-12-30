import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { headers } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { withRetry } from '@/lib/retry';
import { redirect } from 'next/navigation';
import HomePageClient from '@/components/HomePageClient';
import type { LandingCourse } from '@/components/landing/CourseCatalogSection';

// This page conditionally redirects authenticated users — skip static generation
export const dynamic = 'force-dynamic';

const getCachedLandingData = unstable_cache(
  async () => {
    let courseJourneyCourses: LandingCourse[] = [];
    let featuredTutors: Array<{
      id: string;
      fullName: string;
      bio: string | null;
      institutionName: string | null;
      courses: string[];
    }> = [];
    let sampleResource: { label: string; href: string } | null = null;

    const [coursesResult, tutorsResult, quizResult] = await Promise.allSettled([
      prisma.course.findMany({
        where: { isPublished: true, programmeId: { not: null } },
        orderBy: { code: 'asc' },
        select: {
          id: true,
          code: true,
          title: true,
          description: true,
          thumbnail: true,
          category: true,
          year: true,
          yearNumber: true,
          period: true,
          programme: {
            select: {
              name: true,
              shortName: true,
              code: true,
              institution: { select: { name: true, slug: true } },
            },
          },
          _count: {
            select: {
              videos: true,
              lectureSlides: true,
              quizzes: true,
              pastPapers: true,
            },
          },
        },
      }),
      prisma.tutor.findMany({
        where: { isActive: true, isVerified: true },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: {
          id: true,
          fullName: true,
          bio: true,
          institution: { select: { name: true } },
          specialties: {
            select: {
              course: { select: { code: true, title: true } },
            },
          },
          primaryCourses: {
            select: { code: true, title: true },
          },
        },
      }),
      prisma.quiz.findFirst({
        where: { isPublished: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true },
      }),
    ]);

    if (coursesResult.status === 'fulfilled') {
      courseJourneyCourses = coursesResult.value.map((course) => ({
        id: course.id,
        code: course.code,
        title: course.title,
        description: course.description,
        thumbnail: course.thumbnail,
        category: course.category,
        year: course.year,
        yearNumber: course.yearNumber,
        period: course.period,
        institutionName: course.programme?.institution?.name ?? null,
        programmeName: course.programme?.name ?? null,
        programmeShortName: course.programme?.shortName ?? null,
        programmeCode: course.programme?.code ?? null,
        href: course.programme?.institution?.slug
          ? `/explore/${encodeURIComponent(course.programme.institution.slug)}/courses/${encodeURIComponent(course.code)}`
          : `/student/courses/${course.id}`,
        isFree: true,
        counts: {
          videos: course._count.videos,
          slides: course._count.lectureSlides,
          quizzes: course._count.quizzes,
          pastPapers: course._count.pastPapers,
        },
      }));
    } else {
      console.error('[HomePage] Failed to fetch course journey courses:', coursesResult.reason);
    }

    if (tutorsResult.status === 'fulfilled') {
      featuredTutors = tutorsResult.value.map((t) => {
        const courseLabels = new Set<string>();
        for (const s of t.specialties) {
          courseLabels.add(`${s.course.code} · ${s.course.title}`);
        }
        for (const c of t.primaryCourses) {
          courseLabels.add(`${c.code} · ${c.title}`);
        }
        return {
          id: t.id,
          fullName: t.fullName,
          bio: t.bio,
          institutionName: t.institution?.name ?? null,
          courses: Array.from(courseLabels).slice(0, 4),
        };
      });
    } else {
      console.error('[HomePage] Failed to fetch tutors:', tutorsResult.reason);
    }

    if (quizResult.status === 'fulfilled' && quizResult.value) {
      sampleResource = {
        label: quizResult.value.title,
        href: `/student/quizzes/${quizResult.value.id}`,
      };
    } else if (quizResult.status === 'rejected') {
      console.error('[HomePage] Failed to fetch sample quiz:', quizResult.reason);
    }

    return { courseJourneyCourses, featuredTutors, sampleResource };
  },
  ['landing-page-data'],
  { revalidate: 60, tags: ['landing-page'] }
);

export const metadata: Metadata = {
  title: 'Home',
  description: 'A+ Mentality — your one-stop learning platform for Zambian universities. Access courses, quizzes, assignments, past papers, and connect with tutors.',
  openGraph: {
    title: 'A+ Mentality — Learning Platform for Zambian Universities',
    description: 'Access courses, quizzes, assignments, past papers, and connect with tutors.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    siteName: 'A+ Mentality',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'A+ Mentality — Learning Platform',
    description: 'Courses, quizzes, assignments, past papers, and tutor services.',
  },
  alternates: {
    canonical: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  },
};

export default async function HomePage() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  let userId: string | null = null;
  try {
    const authResult = await auth();
    userId = authResult.userId;
  } catch (err) {
    console.error('[HomePage] Clerk auth failed:', err);
    // userId remains null — render guest homepage
  }

  // Redirect logged-in users to their dashboard
  if (userId) {
    let user: Awaited<ReturnType<typeof prisma.user.findUnique>> = null;
    try {
      user = await withRetry(
        () => prisma.user.findUnique({ where: { clerkId: userId } }),
        { attempts: 3, delayMs: 500 }
      );
    } catch (err: unknown) {
      console.error('[HomePage] Failed to find user:', err);
    }

    if (!user) {
      let sessionClaims: unknown = null;
      try {
        const authResult2 = await auth();
        sessionClaims = authResult2.sessionClaims;
      } catch (err) {
        console.error('[HomePage] Clerk session claims failed:', err);
      }
      const claims = typeof sessionClaims === 'object' && sessionClaims !== null
        ? sessionClaims as Record<string, unknown>
        : null;
      const userClaims = typeof claims?.user === 'object' && claims.user !== null
        ? claims.user as Record<string, unknown>
        : null;
      const email =
        (typeof claims?.email === 'string' ? claims.email : null) ||
        (typeof userClaims?.email === 'string' ? userClaims.email : null) ||
        (typeof claims?.emailAddress === 'string' ? claims.emailAddress : null);
      const firstName = typeof claims?.firstName === 'string' ? claims.firstName : null;
      const lastName = typeof claims?.lastName === 'string' ? claims.lastName : null;
      if (email) {
        try {
          user = await withRetry(
            () => prisma.user.findUnique({ where: { email } }),
            { attempts: 3, delayMs: 500 }
          );
          if (user) {
            try {
              user = await withRetry(
                () => prisma.user.update({
                  where: { email },
                  data: { clerkId: userId },
                }),
                { attempts: 3, delayMs: 500 }
              );
            } catch (err: unknown) {
              console.error('[HomePage] Failed to update user clerkId:', err);
            }
          }
        } catch (err: unknown) {
          console.error('[HomePage] Failed to find user by email:', err);
        }
      }
      if (!user) {
        try {
          user = await withRetry(
            () => prisma.user.create({
              data: {
                clerkId: userId,
                email: email || `${userId}@account.invalid`,
                name: firstName ? `${firstName} ${lastName || ''}`.trim() : null,
                role: 'STUDENT',
              },
            }),
            { attempts: 3, delayMs: 500 }
          );
        } catch (error: unknown) {
          console.error('[HomePage] Could not create user:', error);
        }
      }
    }

    const role = user?.role || 'STUDENT';
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
      redirect('/admin');
    } else if (role === 'LECTURER') {
      redirect('/lecturer');
    } else if (role === 'TUTOR') {
      redirect('/tutor');
    } else {
      redirect('/student');
    }
  }

  const { courseJourneyCourses, featuredTutors, sampleResource } = await getCachedLandingData();

  return (
    <>
      {/* Structured data: WebSite with SearchAction */}
      <script
        type="application/ld+json"
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'A+ Mentality',
            url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            description:
              'Learning Management System for Zambian universities — courses, quizzes, assignments, past papers, and tutor services.',
            potentialAction: {
              '@type': 'SearchAction',
              target: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/search?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          }),
        }}
      />
      {/* Landmark for the landing page (UI-014): exactly one <main> per page;
          dashboard routes render their own inside the root #main-content div. */}
      <main>
        <HomePageClient
          courseJourneyCourses={courseJourneyCourses}
          sampleResource={sampleResource}
          featuredTutors={featuredTutors}
          isSignedIn={Boolean(userId)}
        />
      </main>
    </>
  );
}