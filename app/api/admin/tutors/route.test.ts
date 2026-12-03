import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    tutor: { findMany: mocks.findMany, create: mocks.create },
  },
}));

import { GET, POST } from './route';

describe('admin tutor collection tenant scope', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'ADMIN',
      user: { institutionId: 'institution-a' },
    });
    mocks.findMany.mockReset().mockResolvedValue([]);
    mocks.create.mockReset().mockResolvedValue({ id: 'tutor-a' });
  });

  it('scopes tutor listings to the admin institution', async () => {
    const response = await GET(new NextRequest('http://localhost/api/admin/tutors'));

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ institutionId: 'institution-a' }),
    }));
  });

  it('rejects a client-requested institution outside the admin scope', async () => {
    const response = await GET(
      new NextRequest('http://localhost/api/admin/tutors?universityId=institution-b'),
    );

    expect(response.status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it('does not let institution admins create tutors in another institution', async () => {
    const response = await POST(new NextRequest('http://localhost/api/admin/tutors', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Tutor Example',
        email: 'tutor@example.test',
        institutionId: 'institution-b',
      }),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});