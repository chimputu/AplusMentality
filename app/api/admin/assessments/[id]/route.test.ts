import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  assertPermission: vi.fn(),
  assertTenantScope: vi.fn(),
  assessmentFindUnique: vi.fn(),
  assessmentUpdate: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/permissions', () => ({
  assertPermission: mocks.assertPermission,
  PermissionError: class PermissionError extends Error {
    status = 403;
  },
}));
vi.mock('@/lib/auth/scope', () => ({
  assertTenantScope: mocks.assertTenantScope,
  TenantScopeError: class TenantScopeError extends Error {
    status = 403;
  },
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: {
      findUnique: mocks.assessmentFindUnique,
      update: mocks.assessmentUpdate,
    },
  },
}));

import { PUT } from './route';

describe('PUT /api/admin/assessments/[id] SUPER_ADMIN passMarkOverride lock', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-db', institutionId: 'inst-1' },
    });
    mocks.assertPermission.mockReset();
    mocks.assertTenantScope.mockReset();
    mocks.assessmentFindUnique.mockReset().mockResolvedValue({
      id: 'a-1',
      passingScore: 50,
      passMarkOverride: false,
      course: { programme: { institutionId: 'inst-1' } },
      questions: [],
    });
    mocks.assessmentUpdate.mockReset().mockImplementation(async ({ data }) => ({ id: 'a-1', ...data }));
  });

  it('forbids ADMIN from enabling passMarkOverride on edit', async () => {
    const req = new NextRequest('http://localhost/api/admin/assessments/a-1', {
      method: 'PUT',
      body: JSON.stringify({ passingScore: 60, passMarkOverride: true }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: 'a-1' }) });
    expect(res.status).toBe(403);
    expect(mocks.assessmentUpdate).not.toHaveBeenCalled();
  });

  it('forbids ADMIN from changing passingScore on an already-overridden assessment', async () => {
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'a-1',
      passingScore: 60,
      passMarkOverride: true,
      course: { programme: { institutionId: 'inst-1' } },
      questions: [],
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/a-1', {
      method: 'PUT',
      body: JSON.stringify({ passingScore: 40 }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: 'a-1' }) });
    expect(res.status).toBe(403);
    expect(mocks.assessmentUpdate).not.toHaveBeenCalled();
  });

  it('allows SUPER_ADMIN to enable passMarkOverride and edit passingScore', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({
      userId: 'super-clerk',
      role: 'SUPER_ADMIN',
      user: { id: 'super-db', institutionId: null },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/a-1', {
      method: 'PUT',
      body: JSON.stringify({ passingScore: 65, passMarkOverride: true }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: 'a-1' }) });
    expect(res.status).toBe(200);
    expect(mocks.assessmentUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        passingScore: 65,
        passMarkOverride: true,
      }),
    }));
  });

  it('rejects non-50 passingScore when passMarkOverride is false', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({
      userId: 'super-clerk',
      role: 'SUPER_ADMIN',
      user: { id: 'super-db', institutionId: null },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/a-1', {
      method: 'PUT',
      body: JSON.stringify({ passingScore: 55 }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: 'a-1' }) });
    expect(res.status).toBe(400);
    expect(mocks.assessmentUpdate).not.toHaveBeenCalled();
  });

  it('strips protected and unknown fields such as courseId, createdBy, and id', async () => {
    const req = new NextRequest('http://localhost/api/admin/assessments/a-1', {
      method: 'PUT',
      body: JSON.stringify({
        id: 'hacked-id',
        courseId: 'other-course',
        createdBy: 'other-user',
        createdAt: '2020-01-01T00:00:00.000Z',
        updatedAt: '2020-01-01T00:00:00.000Z',
        googleFormLastSyncedAt: '2020-01-01T00:00:00.000Z',
        unknownField: 'should-be-ignored',
        title: 'Updated Title',
        keepBestScore: false,
      }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: 'a-1' }) });
    expect(res.status).toBe(200);
    expect(mocks.assessmentUpdate).toHaveBeenCalledTimes(1);
    const updateArg = mocks.assessmentUpdate.mock.calls[0][0].data;
    expect(updateArg).toEqual({
      title: 'Updated Title',
      keepBestScore: false,
    });
    expect(updateArg).not.toHaveProperty('id');
    expect(updateArg).not.toHaveProperty('courseId');
    expect(updateArg).not.toHaveProperty('createdBy');
    expect(updateArg).not.toHaveProperty('createdAt');
    expect(updateArg).not.toHaveProperty('updatedAt');
    expect(updateArg).not.toHaveProperty('googleFormLastSyncedAt');
    expect(updateArg).not.toHaveProperty('unknownField');
  });
});
