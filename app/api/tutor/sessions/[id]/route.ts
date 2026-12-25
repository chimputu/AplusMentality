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

const updateSessionSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    mode: z.enum(['ONLINE', 'PHYSICAL', 'HYBRID']).optional(),
    scheduledAt: z.string().min(10).optional(),
    durationMinutes: z.number().int().min(15).max(480).optional(),
    meetingUrl: httpsUrlSchema,
    location: z.string().trim().max(240).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  })
  .strict();

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Session ID is required' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = updateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid session update', details: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id },
      select: { id: true, fullName: true },
    });
    if (!tutor) {
      return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });
    }

    const existing = await prisma.tutorSession.findFirst({
      where: { id, tutorId: tutor.id },
      select: {
        id: true,
        status: true,
        title: true,
        student: { select: { clerkId: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    let scheduledDate: Date | undefined;
    if (parsed.data.scheduledAt !== undefined) {
      scheduledDate = new Date(parsed.data.scheduledAt);
      if (Number.isNaN(scheduledDate.getTime())) {
        return NextResponse.json({ error: 'Invalid scheduled date/time' }, { status: 400 });
      }
    }

    const updated = await prisma.tutorSession.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.mode !== undefined ? { mode: parsed.data.mode } : {}),
        ...(scheduledDate !== undefined ? { scheduledAt: scheduledDate } : {}),
        ...(parsed.data.durationMinutes !== undefined ? { durationMinutes: parsed.data.durationMinutes } : {}),
        ...(parsed.data.meetingUrl !== undefined ? { meetingUrl: parsed.data.meetingUrl || null } : {}),
        ...(parsed.data.location !== undefined ? { location: parsed.data.location || null } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes || null } : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        student: { select: { id: true, name: true, email: true } },
        request: { select: { id: true, studentName: true, studentEmail: true, courseNeeded: true } },
      },
    });

    const studentClerkId = existing.student?.clerkId;
    if (studentClerkId) {
      const statusChanged = parsed.data.status && parsed.data.status !== existing.status;
      const title = statusChanged
        ? parsed.data.status === 'CANCELLED'
          ? 'Tutoring session cancelled'
          : parsed.data.status === 'COMPLETED'
            ? 'Tutoring session completed'
            : 'Tutoring session updated'
        : 'Tutoring session updated';
      await prisma.notification
        .create({
          data: {
            userId: studentClerkId,
            type: 'TUTOR_SESSION',
            title,
            description: `${tutor.fullName} updated "${updated.title}".`,
          },
        })
        .catch((err: unknown) => {
          console.error('[tutor/sessions PATCH] Notification failed:', err);
        });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[tutor/sessions PATCH] Error:', err);
    return NextResponse.json({ error: 'Failed to update session' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Session ID is required' }, { status: 400 });
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id },
      select: { id: true },
    });
    if (!tutor) {
      return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });
    }

    const existing = await prisma.tutorSession.findFirst({
      where: { id, tutorId: tutor.id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    await prisma.tutorSession.delete({ where: { id: existing.id } });
    return NextResponse.json({ message: 'Session deleted' });
  } catch (err) {
    console.error('[tutor/sessions DELETE] Error:', err);
    return NextResponse.json({ error: 'Failed to delete session' }, { status: 500 });
  }
}
