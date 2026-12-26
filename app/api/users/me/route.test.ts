import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  universityFindUnique: vi.fn(),
  addUserToClerkOrg: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique, update: mocks.userUpdate },
    university: { findUnique: mocks.universityFindUnique },
  },
}));
vi.mock('@/lib/clerk-org', () => ({
  addUserToClerkOrg: mocks.addUserToClerkOrg,
  APP_ROLE_TO_CLERK: { STUDENT: 'org:member' },
}));

import { PATCH } from './route';

const student = {
  id: 'user-a',
  clerkId: 'clerk-student-a',
  role: 'STUDENT',
  institutionId: 'institution-a',
  onboarded: true,
};

function makeRequest(body: unknown) {
  return new NextRequest('http://localhost/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('PATCH /api/users/me onboarding state', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-student-a' });
    mocks.userFindUnique.mockReset().mockResolvedValue(student);
    mocks.userUpdate.mockReset().mockResolvedValue(student);
    mocks.universityFindUnique.mockReset().mockResolvedValue({ clerkOrgId: null });
    mocks.addUserToClerkOrg.mockReset().mockResolvedValue(true);
  });

  it('does not let an onboarded student clear onboarding', async () => {
    const response = await PATCH(makeRequest({ onboarded: false }));

    expect(response.status).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('continues to block direct institution changes for onboarded students', async () => {
    const response = await PATCH(makeRequest({ institutionId: 'institution-b' }));

    expect(response.status).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('blocks onboarded students from changing their own year or period', async () => {
    const yearRes = await PATCH(makeRequest({ year: 3 }));
    expect(yearRes.status).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();

    const periodRes = await PATCH(makeRequest({ period: '2' }));
    expect(periodRes.status).toBe(403);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});