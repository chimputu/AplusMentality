import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  transaction: vi.fn(),
  txFindUnique: vi.fn(),
  txFindMany: vi.fn(),
  txUpdateMany: vi.fn(),
  clerkRoleSync: vi.fn(),
}));

vi.mock('@/lib/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/auth')>(),
  getAuthUser: mocks.getAuthUser,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock('@/lib/clerk-org', () => ({
  updateUserClerkOrgRole: mocks.clerkRoleSync,
  APP_ROLE_TO_CLERK: {
    STUDENT: 'org:member',
    TUTOR: 'org:tutor',
    LECTURER: 'org:lecturer',
    ADMIN: 'org:admin',
    SUPER_ADMIN: 'org:super_admin',
  },
}));

import { POST } from './route';

function makeRequest(userIds: string[], newRole: string) {
  return new NextRequest('http://localhost/api/users/promote/bulk', {
    method: 'POST',
    body: JSON.stringify({ userIds, newRole }),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('bulk role promotion authorization', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-id', clerkId: 'admin-clerk', role: 'ADMIN', institutionId: 'institution-a' },
    });
    mocks.txFindUnique.mockReset().mockResolvedValue({ role: 'ADMIN', institutionId: 'institution-a' });
    mocks.txFindMany.mockReset().mockResolvedValue([]);
    mocks.txUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.mockReset().mockImplementation(async (callback) => callback({
      user: {
        findUnique: mocks.txFindUnique,
        findMany: mocks.txFindMany,
        updateMany: mocks.txUpdateMany,
      },
      securityAuditEvent: {
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    }));
    mocks.clerkRoleSync.mockReset().mockResolvedValue(true);
  });

  it('prevents an institution admin from promoting their own account', async () => {
    mocks.txFindMany.mockResolvedValue([{ clerkId: 'admin-clerk', institutionId: 'institution-a', role: 'ADMIN' }]);

    const response = await POST(makeRequest(['admin-clerk'], 'SUPER_ADMIN'));

    expect(response.status).toBe(403);
    expect(mocks.txUpdateMany).not.toHaveBeenCalled();
  });

  it('prevents institution admins from assigning equal or higher roles', async () => {
    mocks.txFindMany.mockResolvedValue([{ clerkId: 'target-clerk', institutionId: 'institution-a', role: 'ADMIN' }]);

    const response = await POST(makeRequest(['target-clerk'], 'TUTOR'));

    expect(response.status).toBe(403);
    expect(mocks.txUpdateMany).not.toHaveBeenCalled();
  });

  it('does not treat a target without an institution as same-tenant', async () => {
    mocks.txFindMany.mockResolvedValue([{ clerkId: 'target-clerk', institutionId: null, role: 'STUDENT' }]);

    const response = await POST(makeRequest(['target-clerk'], 'TUTOR'));

    expect(response.status).toBe(403);
    expect(mocks.txUpdateMany).not.toHaveBeenCalled();
  });

  it('rejects a mixed batch before changing any user when one target fails hierarchy checks', async () => {
    mocks.txFindMany.mockResolvedValue([
      { clerkId: 'student-clerk', institutionId: 'institution-a', role: 'STUDENT' },
      { clerkId: 'admin-clerk-2', institutionId: 'institution-a', role: 'ADMIN' },
    ]);

    const response = await POST(makeRequest(['student-clerk', 'admin-clerk-2'], 'TUTOR'));

    expect(response.status).toBe(403);
    expect(mocks.txUpdateMany).not.toHaveBeenCalled();
    expect(mocks.clerkRoleSync).not.toHaveBeenCalled();
  });

  it('fails closed when the acting administrator has no institution', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-id', clerkId: 'admin-clerk', role: 'ADMIN', institutionId: null },
    });

    const response = await POST(makeRequest(['target-clerk'], 'TUTOR'));

    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('allows a super admin to change an eligible target in one transaction', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'super-admin-clerk',
      role: 'SUPER_ADMIN',
      user: { id: 'super-admin-id', clerkId: 'super-admin-clerk', role: 'SUPER_ADMIN', institutionId: null },
    });
    mocks.txFindUnique.mockResolvedValue({ role: 'SUPER_ADMIN', institutionId: null });
    mocks.txFindMany.mockResolvedValue([{ id: 'target-id', clerkId: 'target-clerk', institutionId: 'institution-b', role: 'STUDENT' }]);

    const response = await POST(makeRequest(['target-clerk'], 'ADMIN'));

    expect(response.status).toBe(200);
    expect(mocks.txUpdateMany).toHaveBeenCalledWith({
      where: { clerkId: { in: ['target-clerk'] } },
      data: { role: 'ADMIN' },
    });
    expect(mocks.clerkRoleSync).not.toHaveBeenCalled();
  });

  it('rejects batches larger than 100 users', async () => {
    const response = await POST(makeRequest(Array.from({ length: 101 }, (_, index) => `user-${index}`), 'TUTOR'));

    expect(response.status).toBe(400);
    expect(mocks.txUpdateMany).not.toHaveBeenCalled();
  });
});