import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const ALLOWED_STATUSES = new Set(['OPEN', 'REPLIED', 'RESOLVED']);

/**
 * PATCH /api/support-queries/[id]
 * Sender, scoped University Admin, or Platform Owner can resolve or reopen a query.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const status = typeof body?.status === 'string' ? body.status.toUpperCase() : '';

  if (!ALLOWED_STATUSES.has(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const existing = await prisma.supportQuery.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Query not found' }, { status: 404 });
  }

  const canModify =
    auth.role === 'SUPER_ADMIN' ||
    auth.user.id === existing.senderId ||
    (auth.role === 'ADMIN' &&
      Boolean(auth.user.institutionId) &&
      existing.targetType === 'UNIVERSITY_ADMIN' &&
      existing.institutionId === auth.user.institutionId);

  if (!canModify) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const updated = await prisma.supportQuery.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json(updated);
}
