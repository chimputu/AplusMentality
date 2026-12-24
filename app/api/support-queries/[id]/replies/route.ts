import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function canAccessQuery(
  viewer: { id: string; role: string; institutionId?: string | null },
  query: { senderId: string; targetType: string; institutionId: string | null },
): boolean {
  if (viewer.role === 'SUPER_ADMIN') return true;
  if (viewer.id === query.senderId) return true;
  if (
    viewer.role === 'ADMIN' &&
    Boolean(viewer.institutionId) &&
    query.targetType === 'UNIVERSITY_ADMIN' &&
    query.institutionId === viewer.institutionId
  ) {
    return true;
  }
  return false;
}

/**
 * POST /api/support-queries/[id]/replies
 * Sender, scoped University Admin, or Platform Owner can reply to a query.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (message.length < 1 || message.length > 4000) {
    return NextResponse.json(
      { error: 'Reply message must be between 1 and 4000 characters.' },
      { status: 400 },
    );
  }

  const existing = await prisma.supportQuery.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Query not found' }, { status: 404 });
  }

  if (!canAccessQuery({ id: auth.user.id, role: auth.role, institutionId: auth.user.institutionId }, existing)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const senderName =
    auth.user.name ||
    [auth.user.firstName, auth.user.lastName].filter(Boolean).join(' ').trim() ||
    auth.user.email ||
    'User';

  const isReceiverReply = auth.role === 'SUPER_ADMIN' || (auth.role === 'ADMIN' && auth.user.id !== existing.senderId);

  const [reply] = await prisma.$transaction([
    prisma.supportQueryReply.create({
      data: {
        queryId: existing.id,
        senderId: auth.user.id,
        senderName,
        senderRole: auth.role,
        message,
      },
    }),
    prisma.supportQuery.update({
      where: { id: existing.id },
      data: {
        status: isReceiverReply ? 'REPLIED' : existing.status === 'RESOLVED' ? 'OPEN' : existing.status,
      },
    }),
  ]);

  return NextResponse.json(reply, { status: 201 });
}
