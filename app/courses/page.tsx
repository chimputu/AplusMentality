import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { roleCoursesPath } from '@/lib/role-home';

// PWA manifest shortcut target: /courses (role-aware).
export default async function CoursesShortcutPage() {
  const auth = await getAuthUser();
  if (!auth) redirect('/sign-in');
  redirect(roleCoursesPath(auth.role));
}
