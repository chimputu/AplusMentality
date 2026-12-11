import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = {
    invitation: {
      create: vi.fn(),
      update: vi.fn(),
    },
    user: {
      upsert: vi.fn(),
      count: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    securityAuditEvent: {
      createMany: vi.fn(),
    },
  };

  return {
    createInvitation: vi.fn(),
    revokeInvitation: vi.fn(),
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    updateUserMetadata: vi.fn(),
    prisma: {
      university: {
        findUnique: vi.fn(),
      },
      invitation: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      user: {
        count: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
  };
});

vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: vi.fn(async () => ({
    invitations: {
      createInvitation: mocks.createInvitation,
      revokeInvitation: mocks.revokeInvitation,
    },
    users: {
      createUser: mocks.createUser,
      deleteUser: mocks.deleteUser,
      updateUserMetadata: mocks.updateUserMetadata,
    },
  })),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: mocks.prisma,
}));

import {
  addUserDirectlyAndInvite,
  createInvitationByLink,
  InvitationError,
  resendInvitation,
  revokeInvitation,
} from '@/lib/invitations/service';
import {
  assertCanAssignRole,
  assertNotLastSuperAdmin,
  assertRoleInstitutionInvariant,
  LastSuperAdminError,
  RoleAuthorizationError,
  RoleConstraintError,
} from '@/lib/auth/role-guards';
import {
  assertSafeClerkWriteEnv,
  CLERK_DEV_INSTANCE_ID,
  UnsafeClerkEnvironmentError,
} from '@/lib/clerk/safety';

const superAdmin = {
  id: 'sa-1',
  clerkId: 'user_sa_1',
  role: 'SUPER_ADMIN' as const,
  institutionId: null,
};

const uniAdminA = {
  id: 'admin-a',
  clerkId: 'user_admin_a',
  role: 'ADMIN' as const,
  institutionId: 'inst-a',
};

describe('Stage 2.3: Invitation lifecycle, role guards, and last-SUPER_ADMIN protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CLERK_SECRET_KEY = 'sk_test_mock_dev_key';
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
      'pk_test_dG91Y2hlZC1oZWRnZWhvZy00My5jbGVyay5hY2NvdW50cy5kZXYk';
    delete process.env.CLERK_INSTANCE_ID;

    mocks.prisma.university.findUnique.mockResolvedValue({
      id: 'inst-a',
      name: 'University A',
      isActive: true,
      archivedAt: null,
    });
    mocks.createInvitation.mockResolvedValue({
      id: 'inv_clerk_1',
      url: 'https://touched-hedgehog-43.clerk.accounts.dev/accept?ticket=1',
    });
    mocks.revokeInvitation.mockResolvedValue({ id: 'inv_clerk_1', status: 'revoked' });
    mocks.createUser.mockResolvedValue({ id: 'user_clerk_new_1' });
    mocks.prisma.__tx.invitation.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'inv-db-1',
      ...data,
    }));
    mocks.prisma.__tx.invitation.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'inv-db-1',
      ...data,
    }));
    mocks.prisma.__tx.user.upsert.mockImplementation(async ({ create }: { create: Record<string, unknown> }) => ({
      id: 'user-db-new-1',
      ...create,
    }));
  });

  it('refuses Clerk writes when secret key is sk_live_ or publishable key points to a non-dev instance', () => {
    expect(() =>
      assertSafeClerkWriteEnv({
        env: {
          NODE_ENV: 'development',
          CLERK_SECRET_KEY: 'sk_live_forbidden',
        },
      }),
    ).toThrow(UnsafeClerkEnvironmentError);

    expect(() =>
      assertSafeClerkWriteEnv({
        env: {
          NODE_ENV: 'development',
          CLERK_SECRET_KEY: 'sk_test_valid',
          CLERK_INSTANCE_ID: 'ins_3KXovzwbtXWQgbRn5l0TOlae082',
        },
      }),
    ).toThrow(UnsafeClerkEnvironmentError);

    expect(
      assertSafeClerkWriteEnv({
        env: {
          NODE_ENV: 'development',
          CLERK_SECRET_KEY: 'sk_test_valid',
          CLERK_INSTANCE_ID: CLERK_DEV_INSTANCE_ID,
          NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
            'pk_test_dG91Y2hlZC1oZWRnZWhvZy00My5jbGVyay5hY2NvdW50cy5kZXYk',
        },
      }),
    ).toEqual({ mode: 'test', frontendHost: 'touched-hedgehog-43.clerk.accounts.dev' });
  });

  it('SUPER_ADMIN can invite ADMIN via link with publicMetadata {role, institutionId} and AuditLog', async () => {
    const res = await createInvitationByLink(superAdmin, {
      email: 'NewAdmin@Example.com',
      role: 'ADMIN',
      institutionId: 'inst-a',
    });

    expect(mocks.createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        emailAddress: 'newadmin@example.com',
        publicMetadata: { role: 'ADMIN', institutionId: 'inst-a' },
      }),
    );
    expect(res.invitation.status).toBe('PENDING');
    expect(res.invitation.role).toBe('ADMIN');
    expect(res.invitation.institutionId).toBe('inst-a');
    expect(mocks.prisma.__tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'sa-1',
          action: 'invitation.created',
          targetType: 'invitation',
        }),
      }),
    );
  });

  it('NEVER allows SUPER_ADMIN to be invited through the invite form', async () => {
    await expect(
      createInvitationByLink(superAdmin, {
        email: 'evil@example.com',
        role: 'SUPER_ADMIN',
        institutionId: null,
      }),
    ).rejects.toThrow(RoleAuthorizationError);
    expect(mocks.createInvitation).not.toHaveBeenCalled();
  });

  it('blocks University ADMIN from inviting ADMIN or another university, allows LECTURER/TUTOR/STUDENT for own university', async () => {
    await expect(
      createInvitationByLink(uniAdminA, {
        email: 'peer@example.com',
        role: 'ADMIN',
        institutionId: 'inst-a',
      }),
    ).rejects.toThrow(RoleAuthorizationError);

    await expect(
      createInvitationByLink(uniAdminA, {
        email: 'cross@example.com',
        role: 'LECTURER',
        institutionId: 'inst-b',
      }),
    ).rejects.toThrow(RoleAuthorizationError);

    const allowed = await createInvitationByLink(uniAdminA, {
      email: 'lecturer@uni-a.edu',
      role: 'LECTURER',
    });
    expect(allowed.invitation.institutionId).toBe('inst-a');
    expect(allowed.invitation.role).toBe('LECTURER');
  });

  it('blocks inviting users to an archived university', async () => {
    mocks.prisma.university.findUnique.mockResolvedValueOnce({
      id: 'inst-archived',
      name: 'Archived U',
      isActive: false,
      archivedAt: new Date('2026-01-01T00:00:00Z'),
    });

    await expect(
      createInvitationByLink(superAdmin, {
        email: 'student@archived.edu',
        role: 'STUDENT',
        institutionId: 'inst-archived',
      }),
    ).rejects.toThrow(InvitationError);
  });

  it('SUPER_ADMIN direct-add creates Clerk user AND sends confirmation invitation + audit logs both', async () => {
    const res = await addUserDirectlyAndInvite(superAdmin, {
      email: 'direct.admin@uni-a.edu',
      firstName: 'Ada',
      lastName: 'Lovelace',
      role: 'ADMIN',
      institutionId: 'inst-a',
    });

    expect(mocks.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        emailAddress: ['direct.admin@uni-a.edu'],
        publicMetadata: { role: 'ADMIN', institutionId: 'inst-a' },
      }),
    );
    expect(mocks.createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        emailAddress: 'direct.admin@uni-a.edu',
        publicMetadata: { role: 'ADMIN', institutionId: 'inst-a' },
      }),
    );
    expect(res.user.role).toBe('ADMIN');
    expect(res.invitation.status).toBe('PENDING');
    expect(mocks.prisma.__tx.auditLog.create).toHaveBeenCalledTimes(2);
  });

  it('resend revokes the previous PENDING invitation, issues a new Clerk invitation, and audit logs it', async () => {
    mocks.prisma.invitation.findUnique.mockResolvedValueOnce({
      id: 'inv-old',
      clerkInvitationId: 'inv_clerk_old',
      email: 'tutor@uni-a.edu',
      role: 'TUTOR',
      institutionId: 'inst-a',
      status: 'PENDING',
    });
    mocks.createInvitation.mockResolvedValueOnce({
      id: 'inv_clerk_new',
      url: 'https://touched-hedgehog-43.clerk.accounts.dev/accept?ticket=2',
    });

    const res = await resendInvitation(uniAdminA, 'inv-old');

    expect(mocks.revokeInvitation).toHaveBeenCalledWith('inv_clerk_old');
    expect(mocks.prisma.__tx.invitation.update).toHaveBeenCalledWith({
      where: { id: 'inv-old' },
      data: { status: 'REVOKED' },
    });
    expect(res.invitation.clerkInvitationId).toBe('inv_clerk_new');
    expect(mocks.prisma.__tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'invitation.resent' }),
      }),
    );
  });

  it('revoke marks invitation REVOKED in Clerk and DB and writes AuditLog', async () => {
    mocks.prisma.invitation.findUnique.mockResolvedValueOnce({
      id: 'inv-1',
      clerkInvitationId: 'inv_clerk_1',
      email: 'tutor@uni-a.edu',
      role: 'TUTOR',
      institutionId: 'inst-a',
      status: 'PENDING',
    });

    const res = await revokeInvitation(uniAdminA, 'inv-1');

    expect(mocks.revokeInvitation).toHaveBeenCalledWith('inv_clerk_1');
    expect(res.invitation.status).toBe('REVOKED');
    expect(mocks.prisma.__tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'invitation.revoked' }),
      }),
    );
  });

  it('blocks deleting, demoting, or deactivating the last active SUPER_ADMIN', async () => {
    mocks.prisma.__tx.user.count.mockResolvedValueOnce(1);
    await expect(
      assertNotLastSuperAdmin(mocks.prisma.__tx, { id: 'sa-1', role: 'SUPER_ADMIN' }, 'delete'),
    ).rejects.toThrow(LastSuperAdminError);

    mocks.prisma.__tx.user.count.mockResolvedValueOnce(1);
    await expect(
      assertNotLastSuperAdmin(mocks.prisma.__tx, { id: 'sa-1', role: 'SUPER_ADMIN' }, 'demote', 'ADMIN'),
    ).rejects.toThrow(LastSuperAdminError);

    mocks.prisma.__tx.user.count.mockResolvedValueOnce(2);
    await expect(
      assertNotLastSuperAdmin(mocks.prisma.__tx, { id: 'sa-1', role: 'SUPER_ADMIN' }, 'demote', 'ADMIN'),
    ).resolves.toBeUndefined();
  });

  it('enforces role-institution invariants in code', () => {
    expect(() => assertRoleInstitutionInvariant('SUPER_ADMIN', 'inst-a')).toThrow(RoleConstraintError);
    expect(() => assertRoleInstitutionInvariant('SUPER_ADMIN', null)).not.toThrow();
    expect(() => assertRoleInstitutionInvariant('ADMIN', null)).toThrow(RoleConstraintError);
    expect(() => assertRoleInstitutionInvariant('LECTURER', null)).toThrow(RoleConstraintError);
    expect(() => assertRoleInstitutionInvariant('TUTOR', null)).toThrow(RoleConstraintError);
    expect(() => assertRoleInstitutionInvariant('STUDENT', null, true)).toThrow(RoleConstraintError);
    expect(() => assertRoleInstitutionInvariant('STUDENT', null, false)).not.toThrow();
    expect(() => assertCanAssignRole('ADMIN', 'STUDENT', 'SUPER_ADMIN')).toThrow(RoleAuthorizationError);
  });
});
