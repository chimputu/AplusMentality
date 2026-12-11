import type { Role } from '@/generated/prisma/enums';
import { checkRoleHierarchy } from '@/lib/auth';

export class LastSuperAdminError extends Error {
  readonly status = 409;
  constructor(message = 'Operation blocked: you cannot remove, demote, or deactivate the last SUPER_ADMIN.') {
    super(message);
    this.name = 'LastSuperAdminError';
  }
}

export class RoleConstraintError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'RoleConstraintError';
  }
}

export class RoleAuthorizationError extends Error {
  readonly status = 403;
  constructor(message: string) {
    super(message);
    this.name = 'RoleAuthorizationError';
  }
}

interface UserCountTx {
  user: {
    count(args: {
      where: {
        role: 'SUPER_ADMIN';
        NOT?: { clerkId: { startsWith: string } };
      };
    }): Promise<number>;
  };
}

/**
 * Prevent deleting, demoting, or deactivating the last active SUPER_ADMIN.
 * Must be called inside the same transaction as the mutating query (or before it).
 */
export async function assertNotLastSuperAdmin(
  tx: unknown,
  targetUser: { id: string; role: Role | string },
  operation: 'demote' | 'delete' | 'deactivate',
  nextRole?: Role | string,
): Promise<void> {
  if (targetUser.role !== 'SUPER_ADMIN') return;
  if (operation === 'demote' && nextRole === 'SUPER_ADMIN') return;

  const client = tx as UserCountTx;
  const activeSuperAdminCount = await client.user.count({
    where: {
      role: 'SUPER_ADMIN',
      NOT: { clerkId: { startsWith: 'deleted_' } },
    },
  });

  if (activeSuperAdminCount <= 1) {
    throw new LastSuperAdminError(
      `Cannot ${operation} the last active SUPER_ADMIN account. Promote or bootstrap another SUPER_ADMIN first.`,
    );
  }
}

/**
 * Enforce the DB role-institution invariant in application code as well:
 * - SUPER_ADMIN: institutionId MUST be null
 * - ADMIN / LECTURER / TUTOR: institutionId MUST be non-null
 * - STUDENT: institutionId MUST be non-null when onboarded === true
 */
export function assertRoleInstitutionInvariant(
  role: Role,
  institutionId: string | null | undefined,
  onboarded = true,
): void {
  if (role === 'SUPER_ADMIN') {
    if (institutionId !== null && institutionId !== undefined) {
      throw new RoleConstraintError('SUPER_ADMIN must have a null institutionId.');
    }
    return;
  }

  if (role === 'ADMIN' || role === 'LECTURER' || role === 'TUTOR') {
    if (!institutionId) {
      throw new RoleConstraintError(`${role} must be assigned to an institution.`);
    }
    return;
  }

  if (role === 'STUDENT' && onboarded && !institutionId) {
    throw new RoleConstraintError('Onboarded STUDENT must be assigned to an institution.');
  }
}

/**
 * Enforce who may grant or assign which roles:
 * - SUPER_ADMIN is NEVER available from the invite form.
 * - Only a SUPER_ADMIN can create or promote another SUPER_ADMIN.
 * - University ADMINs may only assign/invite STUDENT, TUTOR, LECTURER (never ADMIN or SUPER_ADMIN).
 */
export function assertCanAssignRole(
  actorRole: Role,
  targetCurrentRole: Role | null,
  nextRole: Role,
  options?: { viaInviteForm?: boolean },
): void {
  if (options?.viaInviteForm && nextRole === 'SUPER_ADMIN') {
    throw new RoleAuthorizationError('SUPER_ADMIN cannot be invited through the invitation form.');
  }

  if (nextRole === 'SUPER_ADMIN' && actorRole !== 'SUPER_ADMIN') {
    throw new RoleAuthorizationError('Only a SUPER_ADMIN can create or promote a SUPER_ADMIN.');
  }

  if (actorRole === 'ADMIN' && (nextRole === 'ADMIN' || nextRole === 'SUPER_ADMIN')) {
    throw new RoleAuthorizationError('University ADMINs cannot assign ADMIN or SUPER_ADMIN roles.');
  }

  if (targetCurrentRole) {
    const hierarchy = checkRoleHierarchy(actorRole, targetCurrentRole, nextRole);
    if (!hierarchy.allowed) {
      throw new RoleAuthorizationError(hierarchy.reason ?? 'Role assignment is not allowed.');
    }
  }
}
