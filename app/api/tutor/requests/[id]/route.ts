import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const updateRequestSchema = z
  .object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'COMPLETED']),
    preferredAt: z.string().trim().max(120).optional().nullable(),
    adminNotes: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

const ALLOWED_TRANSITIONS: Record<string, Set<string>> = {
  PENDING: new Set(['ACCEPTED', 'REJECTED']),
  ACCEPTED: new Set(['ACCEPTED', 'COMPLETED', 'REJECTED']),
  REJECTED: new Set([]),
  COMPLETED: new Set([]),
};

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
    return NextResponse.json({ error: 'Request ID is required' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = updateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request update', details: parsed.error.issues },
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

    const existing = await prisma.tutorRequest.findFirst({
      where: { id, tutorId: tutor.id },
      select: {
        id: true,
        status: true,
        courseNeeded: true,
        student: { select: { clerkId: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Tutoring request not found' }, { status: 404 });
    }

    const allowedNext = ALLOWED_TRANSITIONS[existing.status] ?? new Set<string>();
    if (!allowedNext.has(parsed.data.status)) {
      return NextResponse.json(
        { error: `Cannot change request from ${existing.status} to ${parsed.data.status}` },
        { status: 409 },
      );
    }

    const updated = await prisma.tutorRequest.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.preferredAt !== undefined ? { preferredAt: parsed.data.preferredAt || null } : {}),
        ...(parsed.data.adminNotes !== undefined ? { adminNotes: parsed.data.adminNotes || null } : {}),
      },
      select: {
        id: true,
        status: true,
        preferredAt: true,
        adminNotes: true,
        updatedAt: true,
      },
    });

    // Best-effort in-app notification for the student when linked to an account
    const studentClerkId = existing.student?.clerkId;
    if (studentClerkId && (existing.status !== parsed.data.status || parsed.data.preferredAt || parsed.data.adminNotes)) {
      const courseLabel = existing.courseNeeded ? ` for ${existing.courseNeeded}` : '';
      const statusCopy: Record<'ACCEPTED' | 'REJECTED' | 'COMPLETED', { title: string; description: string }> = {
        ACCEPTED: {
          title: 'Tutoring request accepted',
          description: `${tutor.fullName} accepted your tutoring request${courseLabel}.${updated.preferredAt ? ` Time: ${updated.preferredAt}.` : ''}${updated.adminNotes ? ` Note: ${updated.adminNotes}` : ''}`,
        },
        REJECTED: {
          title: 'Tutoring request declined',
          description: `${tutor.fullName} could not take your tutoring request${courseLabel}.${updated.adminNotes ? ` Reason: ${updated.adminNotes}` : ''}`,
        },
        COMPLETED: {
          title: 'Tutoring session completed',
          description: `${tutor.fullName} marked your tutoring session${courseLabel} as completed.`,
        },
      };
      const copy = statusCopy[parsed.data.status];
      await prisma.notification
        .create({
          data: {
            userId: studentClerkId,
            type: 'TUTOR_REQUEST',
            title: copy.title,
            description: copy.description,
          },
        })
        .catch((err: unknown) => {
          console.error('[tutor/requests PATCH] Notification failed:', err);
        });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[tutor/requests PATCH] Error:', err);
    return NextResponse.json({ error: 'Failed to update tutoring request' }, { status: 500 });
  }
}
