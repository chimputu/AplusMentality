import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { createRateLimit } from '@/lib/rate-limit';
import { calculateTutoringQuote, type TutoringWorkloadLevel } from '@/lib/tutoring-pricing';
import { z } from 'zod';

const tutorRequestLimiter = createRateLimit({
  maxRequests: 5,
  windowMs: 60_000,
  prefix: 'tutor-request',
});

const optionalText = (maxLength: number) =>
  z.string().trim().max(maxLength).nullish().transform((value) => value || null);

const tutorRequestSchema = z.object({
  courseId: optionalText(80),
  courseNeeded: optionalText(120),
  sessionType: z.enum(['PERSONAL', 'GROUP']).default('PERSONAL'),
  deliveryMode: z.enum(['ONLINE', 'PHYSICAL', 'HYBRID']).default('ONLINE'),
  // Accepted only so older clients do not 400; ALWAYS ignored in favour of server calculation.
  quotedRate: z.union([
    z.number(),
    z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/).transform(Number),
  ]).nullish()
    .transform((value) => value ?? null)
    .refine((value) =>
      value === null || (Number.isFinite(value) && value >= 0 && value <= 99_999_999.99)
    ),
  preferredAt: z.string().trim().max(80).nullish()
    .transform((value) => value || null)
    .refine((value) => value === null || Number.isFinite(Date.parse(value))),
  message: z.string().trim().min(1).max(2000),
  studentPhone: optionalText(40),
}).strict();

// POST — send tutor request with server-calculated price snapshot
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const limiterKey = createHash('sha256').update(userId).digest('hex');
    const rateLimit = await tutorRequestLimiter(limiterKey);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many tutor requests. Try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.max(1, Math.ceil(rateLimit.resetIn / 1000))) },
        }
      );
    }

    const student = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!student) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const parsedBody = tutorRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: 'Invalid tutor request details' }, { status: 400 });
    }

    const tutor = await prisma.tutor.findUnique({ where: { id } });
    if (!tutor || !tutor.isActive) {
      return NextResponse.json({ error: 'Tutor not found or inactive' }, { status: 404 });
    }

    // Look up course workload level on the server — NEVER trust client-sent prices.
    let courseId: string | null = parsedBody.data.courseId;
    let courseNeeded: string | null = parsedBody.data.courseNeeded;
    let courseWorkloadLevel: TutoringWorkloadLevel | null = null;

    if (courseId) {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, code: true, title: true, tutoringWorkloadLevel: true },
      });
      if (!course) {
        return NextResponse.json({ error: 'Selected course not found' }, { status: 404 });
      }
      courseId = course.id;
      courseNeeded = courseNeeded || `${course.code} — ${course.title}`;
      courseWorkloadLevel = course.tutoringWorkloadLevel ?? null;
    }

    // Compute authoritative server-side price snapshot.
    // Client-supplied parsedBody.data.quotedRate is intentionally ignored.
    const priceQuote = calculateTutoringQuote({
      sessionType: parsedBody.data.sessionType,
      deliveryMode: parsedBody.data.deliveryMode,
      workloadLevel: courseWorkloadLevel,
    });

    const request = await prisma.tutorRequest.create({
      data: {
        tutorId: id,
        studentId: student.id,
        studentName: student.name || student.email,
        studentEmail: student.email,
        studentPhone: parsedBody.data.studentPhone,
        courseId,
        courseNeeded,
        sessionType: priceQuote.sessionType,
        deliveryMode: priceQuote.deliveryMode,
        workloadLevel: priceQuote.workloadLevel,
        priceConfirmed: priceQuote.priceConfirmed,
        quotedRate: priceQuote.amount,
        currency: priceQuote.currency,
        preferredAt: parsedBody.data.preferredAt,
        message: parsedBody.data.message,
      },
    });

    return NextResponse.json({ ...request, priceQuote }, { status: 201 });
  } catch (err) {
    console.error('Failed to create tutor request:', err);
    return NextResponse.json({ error: 'Failed to send request' }, { status: 500 });
  }
}
