import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET — list all tutor requests (admin only)
export async function GET(req: NextRequest) {
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const sessionType = searchParams.get('sessionType');

  try {
    const requests = await prisma.tutorRequest.findMany({
      where: {
        ...(status && { status }),
        ...(sessionType && { sessionType }),
        ...(admin.role === 'ADMIN' && {
          tutor: { is: { institutionId: admin.user.institutionId! } },
        }),
      },
      select: {
        id: true,
        tutorId: true,
        studentId: true,
        studentName: true,
        studentEmail: true,
        studentPhone: true,
        courseId: true,
        courseNeeded: true,
        sessionType: true,
        quotedRate: true,
        currency: true,
        preferredAt: true,
        message: true,
        status: true,
        adminNotes: true,
        createdAt: true,
        updatedAt: true,
        tutor: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(requests);
  } catch (err) {
    console.error('Failed to list tutor requests:', err);
    return NextResponse.json({ error: 'Failed to list requests' }, { status: 500 });
  }
}
