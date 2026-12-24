import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// GET — list academic periods for dropdown (public — used by onboarding)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const institutionId = searchParams.get('institutionId');

    const where: { institutionId?: string } = {};
    if (institutionId) where.institutionId = institutionId;

    const periods = await prisma.academicPeriod.findMany({
      where,
      select: {
        id: true,
        name: true,
        order: true,
        institutionId: true,
      },
      orderBy: { order: 'asc' },
    });

    return NextResponse.json({ data: periods, count: periods.length });
  } catch (err) {
    console.error('[admin/periods GET] Error:', err);
    return NextResponse.json(
      { error: 'Failed to fetch periods', data: [], count: 0 },
      { status: 500 }
    );
  }
}
