import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findFirstUser: vi.fn(),
  findManyLogs: vi.fn(),
  countLogs: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findFirst: mocks.findFirstUser },
    userActivityLog: {
      findMany: mocks.findManyLogs,
      count: mocks.countLogs,
      findFirst: vi.fn(),
      groupBy: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { GET } from './route';

function actorAs(role: string, institutionId: string | null, id = 'actor-1') {
  return {
    userId: 'clerk-actor',
    role,
    user: { id, clerkId: 'clerk-actor', role, institutionId, institution: null },
  };
}

async function callAs(userId: string) {
  return GET(new NextRequest(`http://localhost/api/monitoring/users/${userId}/logs`), {
    params: Promise.resolve({ userId }),
  });
}

describe('GET /api/monitoring/users/[userId]/logs scope enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findManyLogs.mockResolvedValue([]);
    mocks.countLogs.mockResolvedValue(0);
  });

  it('401 when unauthenticated', async () => {
    mocks.getAuthUser.mockResolvedValue(null);
    const res = await callAs('anyone');
    expect(res.status).toBe(401);
  });

  it('403 for a university admin requesting a SUPER_ADMIN user', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('ADMIN', 'uni-a'));
    mocks.findFirstUser.mockResolvedValue({
      id: 'sa-1',
      clerkId: 'clerk-sa',
      role: 'SUPER_ADMIN',
      institutionId: null,
      institution: null,
    });
    const res = await callAs('sa-1');
    expect(res.status).toBe(403);
    expect(mocks.findManyLogs).not.toHaveBeenCalled();
  });

  it('403 for a university admin requesting a student of another university', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('ADMIN', 'uni-a'));
    mocks.findFirstUser.mockResolvedValue({
      id: 'stu-b',
      clerkId: 'clerk-stu-b',
      role: 'STUDENT',
      institutionId: 'uni-b',
      institution: { id: 'uni-b', name: 'Other University', shortName: 'OU' },
    });
    const res = await callAs('stu-b');
    expect(res.status).toBe(403);
  });

  it('403 for a non-admin role', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('STUDENT', 'uni-a'));
    mocks.findFirstUser.mockResolvedValue({
      id: 'stu-a',
      clerkId: 'clerk-stu-a',
      role: 'STUDENT',
      institutionId: 'uni-a',
      institution: null,
    });
    const res = await callAs('stu-a');
    expect(res.status).toBe(403);
  });

  it('200 for a university admin requesting an own-university student', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('ADMIN', 'uni-a'));
    mocks.findFirstUser.mockResolvedValue({
      id: 'stu-a',
      clerkId: 'clerk-stu-a',
      name: 'Student A',
      email: 'a@example.com',
      username: null,
      imageUrl: null,
      role: 'STUDENT',
      institutionId: 'uni-a',
      institution: { id: 'uni-a', name: 'University A', shortName: 'UA' },
      banned: false,
      locked: false,
      lastLoginAt: null,
      lastLoginIp: null,
      lastLoginUserAgent: null,
      loginCount: 0,
      createdAt: new Date(),
    });
    const res = await callAs('stu-a');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.id).toBe('stu-a');
    // Per-user queries must be pinned to the resolved DB user id.
    expect(mocks.findManyLogs).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'stu-a', universityId: 'uni-a' }),
      }),
    );
  });

  it('200 for SUPER_ADMIN requesting any user', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('SUPER_ADMIN', null));
    mocks.findFirstUser.mockResolvedValue({
      id: 'stu-b',
      clerkId: 'clerk-stu-b',
      name: 'Student B',
      email: 'b@example.com',
      username: null,
      imageUrl: null,
      role: 'STUDENT',
      institutionId: 'uni-b',
      institution: { id: 'uni-b', name: 'University B', shortName: 'UB' },
      banned: false,
      locked: false,
      lastLoginAt: null,
      lastLoginIp: null,
      lastLoginUserAgent: null,
      loginCount: 0,
      createdAt: new Date(),
    });
    const res = await callAs('stu-b');
    expect(res.status).toBe(200);
  });

  it('404 when the target user does not exist', async () => {
    mocks.getAuthUser.mockResolvedValue(actorAs('SUPER_ADMIN', null));
    mocks.findFirstUser.mockResolvedValue(null);
    const res = await callAs('missing');
    expect(res.status).toBe(404);
  });
});
