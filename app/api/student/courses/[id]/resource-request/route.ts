// app/api/student/courses/[id]/resource-request/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

// POST — signed-in student requests a legal resource for a course (typically empty courses).
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id: courseId } = await context.params;
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, code: true, title: true },
    });
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const details = typeof body.details === 'string' ? body.details.trim() : '';

    if (topic.length < 3 || topic.length > 200) {
      return NextResponse.json(
        { error: 'Please describe the topic or resource needed (3–200 characters).' },
        { status: 400 },
      );
    }

    const created = await prisma.courseResourceRequest.create({
      data: {
        courseId,
        userId: auth.user.clerkId,
        topic,
        details: details ? details.slice(0, 1000) : null,
        status: 'OPEN',
      },
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    console.error('[student/courses/[id]/resource-request POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to submit resource request' },
      { status: 500 },
    );
  }
}
