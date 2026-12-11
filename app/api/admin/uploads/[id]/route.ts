// app/api/admin/uploads/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

// GET — single upload (admin only, tenant-scoped)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'uploads:manage');

    const { id } = await params;

    const upload = await prisma.pendingUpload.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            programme: { select: { institutionId: true } },
          },
        },
      },
    });

    if (!upload) {
      return NextResponse.json({ error: 'Upload not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, upload.course?.programme?.institutionId ?? null);

    return NextResponse.json(upload);
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/uploads/[id] GET] Error');
    return NextResponse.json(
      { error: 'Failed to fetch upload' },
      { status: 500 }
    );
  }
}

// DELETE — delete an upload (admin only, tenant-scoped)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'uploads:manage');

    const { id } = await params;

    const existing = await prisma.pendingUpload.findUnique({
      where: { id },
      select: {
        id: true,
        course: { select: { programme: { select: { institutionId: true } } } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Upload not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, existing.course?.programme?.institutionId ?? null);

    await prisma.pendingUpload.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/uploads/[id] DELETE] Error');
    return NextResponse.json(
      { error: 'Failed to delete upload' },
      { status: 500 }
    );
  }
}
