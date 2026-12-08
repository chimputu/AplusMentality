import { requireAuth } from '@/lib/auth';
import ModerationQueue from '@/components/materials/ModerationQueue';

export const dynamic = 'force-dynamic';

export default async function AdminMaterialsPage() {
  const { role } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  return <ModerationQueue role={role} />;
}