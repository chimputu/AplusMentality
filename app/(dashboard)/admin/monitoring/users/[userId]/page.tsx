import { notFound } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import {
  MonitoringNotFoundError,
  MonitoringScopeError,
  resolveMonitoredUser,
  type MonitoringActor,
} from '@/lib/monitoring/queries';
import UserLogView from '@/components/monitoring/UserLogView';

export const dynamic = 'force-dynamic';

export default async function AdminUserLogsPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const { userId } = await params;

  const actor: MonitoringActor = {
    id: user.id,
    role,
    institutionId: user.institutionId ?? null,
  };

  // Server-side scope check before the client view loads any data:
  // university admins get a 403 page for users outside their scope.
  try {
    await resolveMonitoredUser(actor, userId);
  } catch (error) {
    if (error instanceof MonitoringNotFoundError) notFound();
    if (error instanceof MonitoringScopeError) {
      return (
        <div className="mx-auto w-full max-w-3xl">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
            <h1 className="text-lg font-semibold text-red-700 dark:text-red-300">
              403 — Access denied
            </h1>
            <p className="mt-1 text-sm text-red-600 dark:text-red-400">
              You do not have permission to view this user&apos;s activity logs.
            </p>
          </div>
        </div>
      );
    }
    throw error;
  }

  return <UserLogView userId={userId} />;
}
