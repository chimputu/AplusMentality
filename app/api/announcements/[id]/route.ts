import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'announcements:manage');

    const { id } = await params;

    const existing = await prisma.announcement.findUnique({
      where: { id },
      select: {
        id: true,
        institutionId: true,
        author: { select: { institutionId: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Announcement not found' }, { status: 404 });
    }

    const targetInstitutionId = existing.institutionId ?? existing.author?.institutionId ?? null;
    assertTenantScope(auth.user, targetInstitutionId);

    await prisma.announcement.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[announcements/[id] DELETE] Error');
    return NextResponse.json({ error: 'Failed to delete announcement' }, { status: 500 });
  }
}