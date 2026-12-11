// app/api/admin/assessments/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

// GET — single assessment (admin only, tenant-scoped)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;

    const assessment = await prisma.assessment.findUnique({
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
        questions: { orderBy: { order: 'asc' } },
        _count: {
          select: {
            attempts: true,
            formResponses: true,
          },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);

    return NextResponse.json(assessment);
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] GET] Error');
    return NextResponse.json(
      { error: 'Failed to fetch assessment' },
      { status: 500 }
    );
  }
}

// PUT — update an assessment (admin only, tenant-scoped)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;
    const body = await req.json();

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: { select: { programme: { select: { institutionId: true } } } },
        questions: true,
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);

    const { questions, ...updateData } = body;

    // Build update data with proper date parsing
    const data: Record<string, unknown> = { ...updateData };
    if (data.openAt) data.openAt = new Date(data.openAt as string);
    if (data.closeAt) data.closeAt = new Date(data.closeAt as string);
    if (data.dueDate) data.dueDate = new Date(data.dueDate as string);
    if (data.resultsReleasedAt) data.resultsReleasedAt = new Date(data.resultsReleasedAt as string);

    // Handle questions update if provided
    if (questions !== undefined) {
      await prisma.question.deleteMany({ where: { assessmentId: id } });

      for (const q of questions) {
        await prisma.question.create({
          data: {
            assessmentId: id,
            order: q.order ?? 0,
            type: q.type,
            prompt: q.prompt,
            imageUrl: q.imageUrl,
            options: q.options,
            correctId: q.correctId,
            correctText: q.correctText,
            points: q.points ?? 1,
            explanation: q.explanation,
          },
        });
      }
    }

    const updated = await prisma.assessment.update({
      where: { id },
      data,
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
          },
        },
        questions: { orderBy: { order: 'asc' } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] PUT] Error');
    return NextResponse.json(
      { error: 'Failed to update assessment' },
      { status: 500 }
    );
  }
}

// DELETE — delete an assessment (admin only, tenant-scoped)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    assertPermission(auth, 'assessments:manage');

    const { id } = await params;

    const existing = await prisma.assessment.findUnique({
      where: { id },
      select: {
        id: true,
        course: { select: { programme: { select: { institutionId: true } } } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    assertTenantScope(auth.user, existing.course.programme?.institutionId ?? null);

    await prisma.assessment.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof PermissionError || error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id] DELETE] Error');
    return NextResponse.json(
      { error: 'Failed to delete assessment' },
      { status: 500 }
    );
  }
}
