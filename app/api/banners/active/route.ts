import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const placement = searchParams.get('placement');

    if (placement !== 'HOMEPAGE' && placement !== 'DASHBOARD') {
      return NextResponse.json(
        { error: 'placement query parameter must be HOMEPAGE or DASHBOARD' },
        { status: 400 }
      );
    }

    // Resolve session server-side so callers cannot spoof ?institutionId= to read another university's banners.
    const auth = await getAuthUser().catch(() => null);
    const isAuthenticated = Boolean(auth);
    const userInstitutionId = auth?.user?.institutionId ?? null;
    const isSuperAdmin = auth?.role === 'SUPER_ADMIN';

    // Unauthenticated callers can only read public HOMEPAGE banners.
    if (placement === 'DASHBOARD' && !isAuthenticated) {
      return NextResponse.json({ banners: [], count: 0 });
    }

    const now = new Date();

    let scopeFilter: Record<string, unknown>;
    if (placement === 'HOMEPAGE') {
      // Unauthenticated visitors on the public homepage only see GLOBAL platform-owner banners.
      // Authenticated visitors also see ALL-university banners. University-specific banners stay inside the app.
      scopeFilter = isAuthenticated
        ? { OR: [{ scope: 'GLOBAL' }, { scope: 'ALL' }] }
        : { scope: 'GLOBAL' };
    } else if (isSuperAdmin) {
      // Platform owner can preview/see all active dashboard banners.
      scopeFilter = {};
    } else if (userInstitutionId) {
      scopeFilter = {
        OR: [
          { scope: 'GLOBAL' },
          { scope: 'ALL' },
          {
            scope: 'SPECIFIC',
            targets: { some: { institutionId: userInstitutionId } },
          },
          {
            scope: 'SPECIFIC',
            institutionId: userInstitutionId,
          },
        ],
      };
    } else {
      scopeFilter = {
        OR: [{ scope: 'GLOBAL' }, { scope: 'ALL' }],
      };
    }

    const andClauses: Record<string, unknown>[] = [
      {
        OR: [
          { endsAt: null },
          { endsAt: { gte: now } },
        ],
      },
    ];
    if (Object.keys(scopeFilter).length > 0) {
      andClauses.push(scopeFilter);
    }

    const where: Record<string, unknown> = {
      isActive: true,
      startsAt: { lte: now },
      placement: { in: [placement, 'BOTH'] },
      AND: andClauses,
    };

    const banners = await prisma.banner.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { startsAt: 'desc' }],
      include: {
        institution: {
          select: {
            id: true,
            name: true,
          },
        },
        targets: {
          include: {
            institution: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    const result = banners.map((b) => ({
      id: b.id,
      title: b.title,
      message: b.message,
      ctaLabel: b.ctaLabel,
      ctaUrl: b.ctaUrl,
      imageUrl: b.imageUrl,
      variant: b.variant,
      placement: b.placement,
      scope: b.scope,
      priority: b.priority,
      institution: b.institution,
      targets: b.targets.map((t) => t.institution),
    }));

    return NextResponse.json({ banners: result, count: result.length });
  } catch (error) {
    console.error('[banners] Error:', error);
    // Never return 500 — return empty banners array so the client doesn't crash
    return NextResponse.json({ banners: [], count: 0 });
  }
}
