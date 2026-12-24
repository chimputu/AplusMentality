import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const institutions = await prisma.university.findMany({
      where: {
        isActive: true,
        archivedAt: null,
        type: 'UNIVERSITY',
      },
      select: {
        id: true,
        name: true,
        shortName: true,
        type: true,
        slug: true,
        hasBranches: true,
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ data: institutions, count: institutions.length });
  } catch (error) {
    console.error('Error fetching institutions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch institutions', data: [], count: 0 },
      { status: 500 }
    );
  }
}
