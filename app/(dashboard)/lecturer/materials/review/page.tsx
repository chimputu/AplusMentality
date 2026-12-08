import { requireAuth } from '@/lib/auth';
import ModerationQueue from '@/components/materials/ModerationQueue';

export const dynamic = 'force-dynamic';

export default async function LecturerMaterialsReviewPage() {
  const { role } = await requireAuth(['LECTURER']);
  return <ModerationQueue role={role} />;
}