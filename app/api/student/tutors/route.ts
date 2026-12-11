import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

// GET — browse verified tutors (authenticated students can filter)
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const universityId = searchParams.get('universityId');
  const course = searchParams.get('course');
  const sessionType = searchParams.get('sessionType');

  try {
    const tutors = await prisma.tutor.findMany({
      where: {
        isActive: true,
        isVerified: true,
        ...(universityId && { institutionId: universityId }),
        ...(sessionType && {
          specialties: {
            some: {
              ...(sessionType === 'PERSONAL' && { personalEnabled: true }),
              ...(sessionType === 'GROUP' && { groupEnabled: true }),
            },
          },
        }),
      },
      // Bounded DTO: never expose email/phone/userId for directory browsing.
      select: {
        id: true,
        fullName: true,
        bio: true,
        avatarUrl: true,
        yearsExperience: true,
        availability: true,
        mode: true,
        contactVia: true,
        isVerified: true,
        institutionId: true,
        programmeId: true,
        institution: { select: { name: true } },
        programme: { select: { name: true, shortName: true } },
        specialties: {
          select: {
            id: true,
            personalEnabled: true,
            personalRate: true,
            groupEnabled: true,
            groupRate: true,
            groupMinSize: true,
            groupMaxSize: true,
            currency: true,
            course: { select: { id: true, code: true, title: true } },
          },
        },
      },
      orderBy: { fullName: 'asc' },
    });

    // Filter by course if specified
    let filtered = tutors;
    if (course) {
      filtered = tutors.filter((t) =>
        t.specialties.some((s) =>
          s.course.code.toLowerCase().includes(course.toLowerCase()) ||
          s.course.title.toLowerCase().includes(course.toLowerCase())
        )
      );
    }

    return NextResponse.json(filtered);
  } catch (err) {
    console.error('Failed to list tutors:', err);
    return NextResponse.json({ error: 'Failed to list tutors' }, { status: 500 });
  }
}
