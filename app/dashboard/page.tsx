import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { roleHomePath } from '@/lib/role-home';

// PWA manifest shortcut target: /dashboard (role-aware).
export default async function DashboardShortcutPage() {
  const auth = await getAuthUser();
  if (!auth) redirect('/sign-in');
  redirect(roleHomePath(auth.role));
}
