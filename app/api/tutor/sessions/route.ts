import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const httpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const url = new URL(value);
        return url.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Meeting link must be a valid https:// URL' },
  )
  .optional()
  .nullable();

const createSessionSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    mode: z.enum(['ONLINE', 'PHYSICAL', 'HYBRID']).default('ONLINE'),
    scheduledAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
    durationMinutes: z.number().int().min(15).max(480).default(60),
    meetingUrl: httpsUrlSchema,
    location: z.string().trim().max(240).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    courseId: z.string().trim().min(1).max(64).optional().nullable(),
    requestId: z.string().trim().min(1).max(64).optional().nullable(),
  })
  .strict();

export async function GET() {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id },
      select: { id: true },
    });
    if (!tutor) {
      return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });
    }

    const sessions = await prisma.tutorSession.findMany({
      where: { tutorId: tutor.id },
      include: {
        course: { select: { id: true, code: true, title: true } },
        student: { select: { id: true, name: true, email: true } },
        request: { select: { id: true, studentName: true, studentEmail: true, courseNeeded: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return NextResponse.json(sessions);
  } catch (err) {
    console.error('[tutor/sessions GET] Error:', err);
    return NextResponse.json({ error: 'Failed to load sessions' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid session details', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const scheduledDate = new Date(parsed.data.scheduledAt);
  if (Number.isNaN(scheduledDate.getTime())) {
    return NextResponse.json({ error: 'Invalid scheduled date/time' }, { status: 400 });
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id },
      select: { id: true, fullName: true },
    });
    if (!tutor) {
      return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });
    }

    let studentId: string | null = null;
    let studentClerkId: string | null = null;
    let resolvedCourseId = parsed.data.courseId || null;

    if (parsed.data.requestId) {
      const request = await prisma.tutorRequest.findFirst({
        where: { id: parsed.data.requestId, tutorId: tutor.id },
        select: {
          id: true,
          studentId: true,
          courseId: true,
          student: { select: { clerkId: true } },
          session: { select: { id: true } },
        },
      });
      if (!request) {
        return NextResponse.json({ error: 'Linked tutoring request not found' }, { status: 404 });
      }
      if (request.session) {
        return NextResponse.json(
          { error: 'A session is already scheduled for this request' },
          { status: 409 },
        );
      }
      studentId = request.studentId;
      studentClerkId = request.student?.clerkId ?? null;
      if (!resolvedCourseId && request.courseId) {
        resolvedCourseId = request.courseId;
      }
    }

    const session = await prisma.tutorSession.create({
      data: {
        tutorId: tutor.id,
        studentId,
        requestId: parsed.data.requestId || null,
        courseId: resolvedCourseId,
        title: parsed.data.title,
        mode: parsed.data.mode,
        scheduledAt: scheduledDate,
        durationMinutes: parsed.data.durationMinutes,
        meetingUrl: parsed.data.meetingUrl || null,
        location: parsed.data.location || null,
        notes: parsed.data.notes || null,
        status: 'SCHEDULED',
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        student: { select: { id: true, name: true, email: true } },
        request: { select: { id: true, studentName: true, studentEmail: true, courseNeeded: true } },
      },
    });

    if (studentClerkId) {
      await prisma.notification
        .create({
          data: {
            userId: studentClerkId,
            type: 'TUTOR_SESSION',
            title: 'Tutoring session scheduled',
            description: `${tutor.fullName} scheduled "${session.title}" for ${scheduledDate.toLocaleString('en-ZM', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lusaka' })} CAT.`,
          },
        })
        .catch((err: unknown) => {
          console.error('[tutor/sessions POST] Notification failed:', err);
        });
    }

    return NextResponse.json(session, { status: 201 });
  } catch (err) {
    console.error('[tutor/sessions POST] Error:', err);
    return NextResponse.json({ error: 'Failed to create session' }, { status: 500 });
  }
}
