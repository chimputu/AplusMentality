import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { getStudentCourseProgress } from '@/lib/progress';

export const dynamic = 'force-dynamic';

/**
 * Lightweight progress poll for course views: GET returns the signed-in
 * student's live summary for one course (same numbers the UI renders).
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['STUDENT']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const summary = await getStudentCourseProgress(auth.userId, id);
  return NextResponse.json(summary, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
