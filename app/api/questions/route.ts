import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { assertPermission, PermissionError } from '@/lib/auth/permissions';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';

// GET — list questions for dropdown (admin only, tenant-scoped)
export async function GET(req: NextRequest) {
  try {
    const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized', data: [], count: 0 }, { status: 401 });
    }
    assertPermission(admin, 'questions:manage');
    const institutionId = assertTenantScope(admin.user);

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId');

    const where: Record<string, unknown> = {};
    if (courseId) where.courseId = courseId;
    if (institutionId) {
      where.assessment = { course: { programme: { institutionId } } };
    }

    const questions = await prisma.question.findMany({
      where,
      select: {
        id: true,
        prompt: true,
        type: true,
        courseId: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ data: questions, count: questions.length });
  } catch (err) {
    if (err instanceof PermissionError || err instanceof TenantScopeError) {
      return NextResponse.json({ error: err.message, data: [], count: 0 }, { status: err.status });
    }
    console.error('[questions GET] Error');
    return NextResponse.json(
      { error: 'Failed to fetch questions', data: [], count: 0 },
      { status: 500 }
    );
  }
}
