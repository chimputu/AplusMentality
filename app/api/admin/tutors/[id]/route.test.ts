import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
  transaction: vi.fn(),
  auditCreateMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    tutor: {
      findFirst: mocks.findFirst,
      update: mocks.update,
      deleteMany: mocks.deleteMany,
    },
    $transaction: mocks.transaction,
    securityAuditEvent: { createMany: mocks.auditCreateMany },
  },
}));

import { DELETE, GET, PUT } from './route';

const params = { params: Promise.resolve({ id: 'tutor-b' }) };

describe('admin tutor detail tenant scope', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'ADMIN',
      user: { institutionId: 'institution-a' },
    });
    mocks.findFirst.mockReset().mockResolvedValue(null);
    mocks.update.mockReset();
    mocks.deleteMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.auditCreateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.mockReset().mockImplementation(async (callback) => callback({
      tutor: { deleteMany: mocks.deleteMany },
      securityAuditEvent: { createMany: mocks.auditCreateMany },
    }));
  });

  it('does not return tutors from another institution', async () => {
    const response = await GET(
      new NextRequest('http://localhost/api/admin/tutors/tutor-b'),
      params,
    );

    expect(response.status).toBe(404);
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'tutor-b', institutionId: 'institution-a' },
    }));
  });

  it('does not update a tutor outside the admin institution', async () => {
    const response = await PUT(new NextRequest('http://localhost/api/admin/tutors/tutor-b', {
      method: 'PUT',
      body: JSON.stringify({ fullName: 'Changed name' }),
      headers: { 'Content-Type': 'application/json' },
    }), params);

    expect(response.status).toBe(404);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('does not delete a tutor outside the admin institution', async () => {
    const response = await DELETE(
      new NextRequest('http://localhost/api/admin/tutors/tutor-b', { method: 'DELETE' }),
      params,
    );

    expect(response.status).toBe(404);
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { id: 'tutor-b', institutionId: 'institution-a' },
    });
  });
});