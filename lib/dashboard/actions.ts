'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { isUserAuthorizedForCourse } from '@/lib/auth/scope';

export type DashboardActionResult = { ok: true; message: string } | { ok: false; error: string };

function revalidateDashboards() {
  revalidatePath('/dashboard');
  revalidatePath('/admin');
  revalidatePath('/lecturer');
  revalidatePath('/tutor');
  revalidatePath('/student');
}

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.url().nullable())
  .catch(null);

// ── Create course ──────────────────────────────────────────────────────────
// Mirrors POST /api/courses tenant rules: SUPER_ADMIN anywhere,
// ADMIN/LECTURER only inside their own institution. Adds draft support
// (isPublished) which the API route hardcodes to published.
const createCourseSchema = z.object({
  title: z.string().trim().min(2, 'Title is too short').max(160),
  code: z.string().trim().min(2, 'Course code is too short').max(30),
  programmeId: z.string().min(1, 'Select a programme'),
  year: z.coerce.number().int().min(1).max(6),
  period: z.string().trim().max(10).optional().default(''),
  category: z.string().trim().max(80).optional().default(''),
  level: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  thumbnail: optionalUrl,
  status: z.enum(['published', 'draft']),
});

export async function createCourseAction(input: unknown): Promise<DashboardActionResult> {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'LECTURER']);
  if (!auth) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const parsed = createCourseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid course details.' };
  const d = parsed.data;

  const programme = await prisma.programme.findUnique({
    where: { id: d.programmeId },
    select: { id: true, institutionId: true },
  });
  if (!programme) return { ok: false, error: 'Selected programme was not found.' };

  if (auth.role !== 'SUPER_ADMIN' && (!auth.user.institutionId || programme.institutionId !== auth.user.institutionId)) {
    return { ok: false, error: 'You can only create courses in your own institution.' };
  }

  try {
    const course = await prisma.course.create({
      data: {
        code: d.code.toUpperCase(),
        title: d.title,
        description: d.description || null,
        category: d.category || null,
        level: d.level || null,
        thumbnail: d.thumbnail,
        programmeId: d.programmeId,
        year: d.year,
        period: d.period || null,
        createdBy: auth.userId,
        isPublished: d.status === 'published',
      },
      select: { code: true, isPublished: true },
    });
    revalidateDashboards();
    return { ok: true, message: `Course ${course.code} created${course.isPublished ? '' : ' as a draft'}.` };
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { ok: false, error: 'A course with this code already exists for this programme, year and period.' };
    }
    console.error('[createCourseAction]', err);
    return { ok: false, error: 'Could not create the course. Please try again.' };
  }
}

// ── Create announcement ────────────────────────────────────────────────────
// Mirrors POST /api/announcements: SUPER_ADMIN may target globally or one
// institution; ADMIN is always forced to their own institution server-side.
const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2, 'Title is too short').max(160),
  content: z.string().trim().min(2, 'Message is too short').max(4000),
  institutionId: z.string().trim().max(64).optional().default(''),
});

export async function createAnnouncementAction(input: unknown): Promise<DashboardActionResult> {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const parsed = createAnnouncementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid announcement.' };
  const d = parsed.data;

  let institutionId: string | null = null;
  if (auth.role === 'SUPER_ADMIN') {
    if (d.institutionId) {
      const inst = await prisma.university.findUnique({ where: { id: d.institutionId }, select: { id: true } });
      if (!inst) return { ok: false, error: 'Selected institution was not found.' };
      institutionId = d.institutionId;
    }
  } else {
    institutionId = auth.user.institutionId ?? null;
    if (!institutionId) return { ok: false, error: 'Assign an institution to your account before posting announcements.' };
  }

  try {
    await prisma.announcement.create({
      data: { title: d.title, content: d.content, authorId: auth.userId, institutionId },
    });
    revalidateDashboards();
    return { ok: true, message: 'Announcement published.' };
  } catch (err) {
    console.error('[createAnnouncementAction]', err);
    return { ok: false, error: 'Could not publish the announcement. Please try again.' };
  }
}

// ── Add video by URL (file uploads go through POST /api/videos → Cloudinary) ──
const addVideoSchema = z.object({
  title: z.string().trim().min(2, 'Title is too short').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  courseId: z.string().min(1, 'Select a course'),
  url: z.string().trim().url('Enter a valid video URL'),
  durationSeconds: z.coerce.number().int().min(0).max(60 * 60 * 12).optional().default(0),
});

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]+)/,
    /(?:youtu\.be\/)([\w-]+)/,
    /(?:youtube\.com\/embed\/)([\w-]+)/,
    /(?:youtube\.com\/shorts\/)([\w-]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

export async function addVideoUrlAction(input: unknown): Promise<DashboardActionResult> {
  const auth = await getAuthUser(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const parsed = addVideoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid video details.' };
  const d = parsed.data;

  const course = await prisma.course.findUnique({
    where: { id: d.courseId },
    select: {
      id: true,
      tutorId: true,
      createdBy: true,
      year: true,
      period: true,
      programme: { select: { institutionId: true } },
    },
  });
  if (!course) return { ok: false, error: 'Selected course was not found.' };
  if (!(await isUserAuthorizedForCourse(auth.user, course))) {
    return { ok: false, error: 'You are not authorized to add videos to this course.' };
  }

  const youtubeId = extractYouTubeId(d.url);
  const data = youtubeId
    ? {
        title: d.title,
        description: d.description || null,
        uploadedBy: auth.userId,
        source: 'youtube',
        courseId: d.courseId,
        url: d.url,
        youtubeId,
        thumbnail: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
        duration: d.durationSeconds || null,
      }
    : {
        title: d.title,
        description: d.description || null,
        uploadedBy: auth.userId,
        source: 'external',
        courseId: d.courseId,
        url: d.url,
        duration: d.durationSeconds || null,
      };

  try {
    await prisma.video.create({ data });
    revalidateDashboards();
    return { ok: true, message: 'Video added to the course.' };
  } catch (err) {
    console.error('[addVideoUrlAction]', err);
    return { ok: false, error: 'Could not add the video. Please try again.' };
  }
}
