import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const VALID_CATEGORIES = new Set(['GENERAL', 'ACADEMIC', 'ACCOUNT', 'TECHNICAL', 'SPECIAL']);
const VALID_TARGETS = new Set(['UNIVERSITY_ADMIN', 'PLATFORM_OWNER']);

/**
 * GET /api/support-queries
 * - SUPER_ADMIN: all queries (global + every university)
 * - ADMIN: queries sent to UNIVERSITY_ADMIN in their own institution + queries they sent
 * - STUDENT / LECTURER / TUTOR: only queries they personally sent
 */
export async function GET() {
  const auth = await getAuthUser();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { user, role } = auth;

  let where: Record<string, unknown> = { senderId: user.id };
  if (role === 'SUPER_ADMIN') {
    where = {};
  } else if (role === 'ADMIN' && user.institutionId) {
    where = {
      OR: [
        { senderId: user.id },
        { targetType: 'UNIVERSITY_ADMIN', institutionId: user.institutionId },
      ],
    };
  }

  const queries = await prisma.supportQuery.findMany({
    where,
    include: {
      replies: {
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  // Attach institution names in one lightweight lookup for display
  const instIds = [...new Set(queries.map((q) => q.institutionId).filter((v): v is string => Boolean(v)))];
  const institutions = instIds.length
    ? await prisma.university.findMany({
        where: { id: { in: instIds } },
        select: { id: true, name: true, shortName: true },
      })
    : [];
  const instMap = new Map(institutions.map((i) => [i.id, i.shortName || i.name]));

  return NextResponse.json({
    queries: queries.map((q) => ({
      ...q,
      institutionName: q.institutionId ? (instMap.get(q.institutionId) ?? null) : null,
    })),
    viewer: {
      id: user.id,
      role,
      institutionId: user.institutionId ?? null,
    },
  });
}

/**
 * POST /api/support-queries
 * Allows any authenticated user to send a direct query to either their
 * University Admin or the Platform Owner (SUPER_ADMIN).
 */
export async function POST(req: NextRequest) {
  const auth = await getAuthUser();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const rawCategory = typeof body?.category === 'string' ? body.category.toUpperCase() : 'GENERAL';
  const rawTarget = typeof body?.targetType === 'string' ? body.targetType.toUpperCase() : 'PLATFORM_OWNER';
  const rawInstitutionId = typeof body?.institutionId === 'string' ? body.institutionId.trim() : '';

  if (subject.length < 3 || subject.length > 160) {
    return NextResponse.json(
      { error: 'Subject must be between 3 and 160 characters.' },
      { status: 400 },
    );
  }
  if (message.length < 10 || message.length > 4000) {
    return NextResponse.json(
      { error: 'Message must be between 10 and 4000 characters.' },
      { status: 400 },
    );
  }
  if (!VALID_CATEGORIES.has(rawCategory)) {
    return NextResponse.json({ error: 'Invalid category.' }, { status: 400 });
  }
  if (!VALID_TARGETS.has(rawTarget)) {
    return NextResponse.json({ error: 'Invalid recipient.' }, { status: 400 });
  }

  const { user, role } = auth;
  let institutionId: string | null = user.institutionId ?? null;

  if (rawTarget === 'UNIVERSITY_ADMIN') {
    // Prefer the sender's own institution; allow selecting one only if sender has none (or is SUPER_ADMIN).
    if (!institutionId && rawInstitutionId) {
      const exists = await prisma.university.findUnique({
        where: { id: rawInstitutionId },
        select: { id: true },
      });
      if (!exists) {
        return NextResponse.json({ error: 'Selected university was not found.' }, { status: 400 });
      }
      institutionId = exists.id;
    }
    if (!institutionId) {
      return NextResponse.json(
        { error: 'Please select a university or send your query to the Platform Owner.' },
        { status: 400 },
      );
    }
  } else if (role === 'SUPER_ADMIN' && rawInstitutionId) {
    institutionId = rawInstitutionId;
  }

  const senderName =
    user.name ||
    [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
    user.email ||
    'User';

  const created = await prisma.supportQuery.create({
    data: {
      subject,
      message,
      category: rawCategory,
      targetType: rawTarget,
      status: 'OPEN',
      senderId: user.id,
      senderName,
      senderEmail: user.email ?? null,
      senderRole: role,
      institutionId,
    },
    include: {
      replies: true,
    },
  });

  return NextResponse.json(created, { status: 201 });
}
