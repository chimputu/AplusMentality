import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

function checkLecturerAuth(user: { role?: string } | null | undefined) {
  if (!user || (user.role !== 'LECTURER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) {
    return false;
  }
  return true;
}

// GET: Lecturer fetches their courses
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!checkLecturerAuth(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const courses = await prisma.course.findMany({
      where: { createdBy: userId },
      include: {
        _count: {
          select: {
            enrollments: true,
            quizzes: true,
            videos: true,
            lectureSlides: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ courses });
  } catch (error: unknown) {
    console.error('GET /api/lecturer/courses error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to fetch courses' },
      { status: 500 }
    );
  }
}

// POST: Lecturer creates a new course
export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!checkLecturerAuth(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    // At this point checkLecturerAuth guarantees user is non-null
    if (!user) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { code, title, description, category, level, year, period, programmeId } = body;

    if (!code || !title) {
      return NextResponse.json({ error: 'Code and title are required' }, { status: 400 });
    }

    // SECURITY: Scope lecturer-created courses to their institution
    // If the lecturer has a programme, use it; otherwise require explicit programmeId
    const finalProgrammeId = programmeId || (user?.programmeId ?? null);

    if (user.role === 'LECTURER') {
      if (!finalProgrammeId) {
        return NextResponse.json(
          { error: 'Programme is required. Please complete your profile or specify a programme.' },
          { status: 400 }
        );
      }
      // Verify the programme belongs to the lecturer's institution
      if (user.institutionId) {
        const prog = await prisma.programme.findUnique({
          where: { id: finalProgrammeId },
          select: { institutionId: true },
        });
        if (!prog || prog.institutionId !== user.institutionId) {
          return NextResponse.json(
            { error: 'You can only create courses within your institution.' },
            { status: 403 }
          );
        }
      }
    }

    const course = await prisma.course.create({
      data: {
        code,
        title,
        description,
        category,
        level,
        year,
        period,
        programmeId: finalProgrammeId,
        createdBy: userId,
      },
    });

    return NextResponse.json({ success: true, course }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/lecturer/courses error:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : String(error)) || 'Failed to create course' },
      { status: 500 }
    );
  }
}
