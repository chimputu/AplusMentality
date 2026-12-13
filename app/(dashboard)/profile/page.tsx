export const dynamic = 'force-dynamic';

import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { requireAuth } from '@/lib/auth';
import { ProfileView, type ProfileSession } from '@/components/profile/profile-view';

const PROFILE_ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Platform Owner',
  ADMIN: 'Admin',
  LECTURER: 'Lecturer',
  TUTOR: 'Tutor',
  STUDENT: 'Student',
};

function sessionLabel(parts: Array<string | undefined>): string {
  const label = parts.filter(Boolean).join(' · ');
  return label || 'Unknown device';
}

export default async function ProfilePage() {
  const { userId, role, user } = await requireAuth(PROFILE_ROLES);
  const { sessionId } = await auth();

  let clerkUser: Awaited<ReturnType<typeof currentUser>> = null;
  try {
    clerkUser = await currentUser();
  } catch {
    clerkUser = null;
  }

  // Active Clerk sessions for the Account & Security card. Best-effort:
  // any failure just renders the current-session fallback in the view.
  let sessions: ProfileSession[] = [];
  try {
    const client = await clerkClient();
    const { data } = await client.sessions.getSessionList({
      userId,
      status: 'active',
      limit: 5,
    });
    sessions = data.map((s) => ({
      id: s.id,
      isCurrent: s.id === sessionId,
      deviceLabel: sessionLabel([s.latestActivity?.deviceType, s.latestActivity?.browserName]),
      locationLabel: sessionLabel([s.latestActivity?.city, s.latestActivity?.country]),
      lastActiveAt: s.lastActiveAt,
    }));
  } catch {
    sessions = [];
  }

  const dbFullName =
    user.name ??
    [user.firstName, user.lastName].filter(Boolean).join(' ') ??
    null;
  const fullName = clerkUser?.fullName || dbFullName || 'User';
  const email =
    clerkUser?.primaryEmailAddress?.emailAddress ?? user.email ?? '';
  const imageUrl =
    clerkUser?.hasImage ? clerkUser.imageUrl : (user.imageUrl ?? null);
  const twoFactorEnabled = clerkUser?.twoFactorEnabled ?? false;

  const institutionName =
    user.institution?.shortName ?? user.institution?.name ?? null;
  const scopeLabel =
    role === 'SUPER_ADMIN'
      ? 'Platform Scope'
      : institutionName
        ? 'Institution Scope'
        : 'Personal Scope';
  const subtitle = `${institutionName ?? 'All Universities'} · ${scopeLabel}`;

  return (
    <ProfileView
      fullName={fullName}
      email={email}
      imageUrl={imageUrl}
      roleLabel={ROLE_LABELS[role] ?? role}
      subtitle={subtitle}
      institutionName={institutionName ?? 'Not set'}
      twoFactorEnabled={twoFactorEnabled}
      sessions={sessions}
    />
  );
}
