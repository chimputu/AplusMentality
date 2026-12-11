import type { Role } from '@/generated/prisma/enums';

export type PermissionAction =
  | 'analytics:read'
  | 'institution:create'
  | 'institution:verify'
  | 'institution:read'
  | 'institution:update'
  | 'admin:invite'
  | 'export:all_institutions'
  | 'export:all_users'
  | 'users:manage'
  | 'users:promote'
  | 'banners:manage'
  | 'announcements:manage'
  | 'tutors:manage'
  | 'tutor_applications:review'
  | 'uploads:manage'
  | 'programmes:manage'
  | 'change_requests:review'
  | 'assessments:manage'
  | 'assessments:take'
  | 'questions:manage'
  | 'courses:manage'
  | 'courses:read'
  | 'submissions:grade'
  | 'materials:moderate'
  | 'materials:upload'
  | 'materials:read'
  | 'dropdowns:staff'
  | 'tutor_requests:create'
  | 'profile:update_self'
  | 'system:health';

export const ROLE_PERMISSIONS: Readonly<Record<Role, ReadonlySet<PermissionAction>>> = {
  SUPER_ADMIN: new Set<PermissionAction>([
    'analytics:read',
    'institution:create',
    'institution:verify',
    'institution:read',
    'institution:update',
    'admin:invite',
    'export:all_institutions',
    'export:all_users',
    'users:manage',
    'users:promote',
    'banners:manage',
    'announcements:manage',
    'tutors:manage',
    'tutor_applications:review',
    'uploads:manage',
    'programmes:manage',
    'change_requests:review',
    'assessments:manage',
    'questions:manage',
    'courses:manage',
    'courses:read',
    'submissions:grade',
    'materials:moderate',
    'materials:upload',
    'materials:read',
    'dropdowns:staff',
    'profile:update_self',
    'system:health',
  ]),
  ADMIN: new Set<PermissionAction>([
    'analytics:read',
    'institution:read',
    'institution:update',
    'users:manage',
    'users:promote',
    'banners:manage',
    'announcements:manage',
    'tutors:manage',
    'tutor_applications:review',
    'uploads:manage',
    'programmes:manage',
    'change_requests:review',
    'assessments:manage',
    'questions:manage',
    'courses:manage',
    'courses:read',
    'submissions:grade',
    'materials:moderate',
    'materials:upload',
    'materials:read',
    'dropdowns:staff',
    'profile:update_self',
    'system:health',
  ]),
  LECTURER: new Set<PermissionAction>([
    'assessments:manage',
    'questions:manage',
    'courses:manage',
    'courses:read',
    'submissions:grade',
    'materials:upload',
    'materials:read',
    'dropdowns:staff',
    'profile:update_self',
  ]),
  TUTOR: new Set<PermissionAction>([
    'questions:manage',
    'courses:read',
    'materials:upload',
    'materials:read',
    'dropdowns:staff',
    'profile:update_self',
  ]),
  STUDENT: new Set<PermissionAction>([
    'assessments:take',
    'courses:read',
    'materials:upload',
    'materials:read',
    'tutor_requests:create',
    'profile:update_self',
  ]),
};

export class PermissionError extends Error {
  readonly status = 403;
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export function hasPermission(role: Role | string | null | undefined, action: PermissionAction): boolean {
  if (!role) return false;
  const set = ROLE_PERMISSIONS[role as Role];
  return Boolean(set && set.has(action));
}

export function assertPermission(
  actor: { role?: Role | string | null } | null | undefined,
  action: PermissionAction,
): void {
  if (!actor?.role || !hasPermission(actor.role, action)) {
    throw new PermissionError(`Forbidden: missing permission "${action}".`);
  }
}

export function getAllowedActions(role: Role): PermissionAction[] {
  return [...ROLE_PERMISSIONS[role]];
}

export const ROLE_DEFAULT_DASHBOARD: Readonly<Record<Role, string>> = {
  SUPER_ADMIN: '/admin',
  ADMIN: '/admin',
  LECTURER: '/lecturer',
  TUTOR: '/tutor',
  STUDENT: '/student',
};

export function getDefaultDashboardForRole(role: Role | string): string {
  return ROLE_DEFAULT_DASHBOARD[role as Role] ?? '/student';
}
