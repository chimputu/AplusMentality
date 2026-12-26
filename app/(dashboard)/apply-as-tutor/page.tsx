export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { withRetry } from '@/lib/retry';
import TutorApplicationWizard from './_components/tutor-application-wizard';

export default async function ApplyAsTutorPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  let user;
  try {
    user = await withRetry(
      () => prisma.user.findUnique({ where: { clerkId: userId! } }),
      { attempts: 3, delayMs: 500 }
    );
  } catch (err: unknown) {
    console.error('[ApplyAsTutor] Failed to find user:', (err instanceof Error ? err.message : String(err)));
    redirect('/sign-in');
  }
  if (!user) redirect('/sign-in');
  const u = user;
  if (u.role !== 'STUDENT') redirect('/unauthorized');

  // Check if user is already a verified tutor
  if (u.isVerifiedTutor) {
    redirect('/student');
  }

  // Redirect applicants who already have an active or approved application
  // so they see their live status banner instead of re-filling the wizard.
  try {
    const existing = await withRetry(
      () =>
        prisma.tutorApplication.findUnique({
          where: { userId: u.id },
          select: { status: true },
        }),
      { attempts: 3, delayMs: 500 },
    );
    if (
      existing &&
      (existing.status === 'PENDING' ||
        existing.status === 'UNDER_REVIEW' ||
        existing.status === 'APPROVED')
    ) {
      redirect('/apply-as-tutor/status');
    }
  } catch (err: unknown) {
    // Allow Next.js redirect errors to bubble up.
    if (err && typeof err === 'object' && 'digest' in err && typeof err.digest === 'string' && err.digest.startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    console.error('[ApplyAsTutor] Failed to check existing application');
  }

  // Published courses the applicant can choose to teach (filtered by institution in the wizard)
  const courseRows = await prisma.course
    .findMany({
      where: { isPublished: true, tutorId: null },
      select: { id: true, code: true, title: true, programme: { select: { institutionId: true } } },
      orderBy: { code: 'asc' },
      take: 1500,
    })
    .catch(() => []);
  const courses = courseRows.map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    institutionId: c.programme?.institutionId ?? null,
  }));

  return (
    <div className="p-4 md:p-8">
      <TutorApplicationWizard courses={courses} />
    </div>
  );
}
