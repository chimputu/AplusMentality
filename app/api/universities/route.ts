import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const institutions = await prisma.university.findMany({
      where: { isActive: true, archivedAt: null },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        shortName: true,
        type: true,
        city: true,
        province: true,
      },
    });

    return NextResponse.json(
        institutions.map((institution) => ({
          id: institution.id,
          name: institution.name,
          code: institution.shortName || institution.slug,
          slug: institution.slug,
          shortName: institution.shortName,
          type: institution.type,
          city: institution.city,
          province: institution.province,
          source: 'institution',
        }))
    );
  } catch (error) {
    console.error('[universities GET] Error:', error);
    return NextResponse.json(
        { error: 'Failed to fetch universities' },
        { status: 500 }
    );
  }
}