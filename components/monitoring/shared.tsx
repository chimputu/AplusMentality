import { cn } from '@/lib/utils';

export type MonitoringMode = 'super-admin' | 'university-admin';

export interface MonitoringUserRef {
  id: string;
  name: string | null;
  email: string;
  imageUrl: string | null;
  role: string;
}

export interface MonitoringLogRow {
  id: string;
  userId: string;
  universityId: string | null;
  userRole: string;
  category: string;
  action: string;
  status: 'SUCCESS' | 'FAILED' | 'WARNING';
  ipAddress: string | null;
  userAgent: string | null;
  location: string | null;
  resourceType: string | null;
  resourceId: string | null;
  metadata: unknown;
  createdAt: string;
  user: MonitoringUserRef | null;
  university: { id: string; name: string; shortName: string | null } | null;
}

export interface MonitoringSummary {
  activeUsersToday: number;
  totalLogins24h: number;
  totalLogins7d: number;
  failedLogins24h: number;
  warnings24h: number;
  monitoredAccounts: number;
  roleBreakdown: { role: string; count: number }[];
  recentAlerts: MonitoringLogRow[];
}

export interface MonitoredUserRow {
  id: string;
  clerkId: string;
  name: string | null;
  email: string;
  username: string | null;
  imageUrl: string | null;
  role: string;
  institutionId: string | null;
  institution: { id: string; name: string; shortName: string | null } | null;
  banned: boolean;
  locked: boolean;
  status: string;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  lastLoginUserAgent: string | null;
  loginCount: number;
  failedLogins7d: number;
  lastDevice: string;
  lastLogin: {
    ipAddress: string | null;
    userAgent: string | null;
    location: string | null;
    createdAt: string;
  } | null;
}

export const LOG_CATEGORY_LABELS: Record<string, string> = {
  AUTH_LOGIN: 'Login',
  AUTH_LOGOUT: 'Logout',
  AUTH_FAILED: 'Failed Login',
  SESSION_REVOKED: 'Session Revoked',
  ROLE_CHANGE: 'Role Change',
  CONTENT_UPLOAD: 'Content Upload',
  ASSESSMENT_ACTIVITY: 'Assessment Activity',
  ADMIN_ACTION: 'Admin Action',
  SECURITY_ALERT: 'Security Alert',
};

export function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    ADMIN: 'University Admin',
    UNIVERSITY_ADMIN: 'University Admin',
    LECTURER: 'Lecturer',
    TUTOR: 'Tutor',
    STUDENT: 'Student',
  };
  return labels[role] ?? role;
}

const ROLE_BADGE_CLASSES: Record<string, string> = {
  SUPER_ADMIN: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
  ADMIN: 'bg-amber-50 text-warning border-warning/30 dark:bg-amber-950/50 dark:text-amber-300 dark:border-warning/30',
  UNIVERSITY_ADMIN: 'bg-amber-50 text-warning border-warning/30 dark:bg-amber-950/50 dark:text-amber-300 dark:border-warning/30',
  LECTURER: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  TUTOR: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800',
  STUDENT: 'bg-primary-light text-primary border-primary/30 dark:bg-blue-950/50 dark:text-blue-300 dark:border-primary/30',
};

export function RoleBadge({ role }: { role: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        ROLE_BADGE_CLASSES[role] ?? 'bg-slate-50 text-muted-foreground border-slate-200',
      )}
    >
      {roleLabel(role)}
    </span>
  );
}

const STATUS_CLASSES: Record<string, string> = {
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  FAILED: 'bg-red-50 text-red-700 border-destructive/30 dark:bg-red-950/50 dark:text-red-300 dark:border-destructive/30',
  WARNING: 'bg-amber-50 text-warning border-warning/30 dark:bg-amber-950/50 dark:text-amber-300 dark:border-warning/30',
};

export function StatusPill({ status }: { status: string }) {
  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_CLASSES[status] ?? STATUS_CLASSES.SUCCESS,
      )}
    >
      {label}
    </span>
  );
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function userDisplayName(user: MonitoringUserRef | null | undefined): string {
  return user?.name?.trim() || user?.email || 'Unknown user';
}

export function userInitials(user: MonitoringUserRef | null | undefined): string {
  const name = userDisplayName(user);
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || '?';
}
