import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  authorizeMaterialUpload: vi.fn(),
  rateLimit: vi.fn(),
  reserveDailyQuota: vi.fn(),
  releaseDailyQuota: vi.fn(),
  tutorFindFirst: vi.fn(),
  transactionCallback: vi.fn(),
  transaction: {
    material: { create: vi.fn() },
    materialSelectedStudent: { createMany: vi.fn() },
    tag: { findFirst: vi.fn(), create: vi.fn() },
    materialTag: { create: vi.fn() },
    securityAuditEvent: { createMany: vi.fn() },
  },
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/materials/permissions', () => ({ authorizeMaterialUpload: mocks.authorizeMaterialUpload }));
vi.mock('@/lib/materials/catalog', () => ({ listVisibleMaterials: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    tutor: { findFirst: mocks.tutorFindFirst },
    $transaction: mocks.transactionCallback,
  },
}));
vi.mock('@/lib/rate-limit', () => ({
  createRateLimit: () => mocks.rateLimit,
  reserveDailyQuota: mocks.reserveDailyQuota,
  releaseDailyQuota: mocks.releaseDailyQuota,
}));

import { POST } from './route';

function makeRequest(role = 'STUDENT') {
  const isPlatformAdmin = role === 'SUPER_ADMIN';
  return new NextRequest('https://example.test/api/materials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Course video',
      type: 'VIDEO',
      visibility: isPlatformAdmin ? 'PUBLIC' : 'COURSE',
      courseId: isPlatformAdmin ? null : 'course-a',
      rightsToShare: true,
      externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
    }),
  });
}

function makeAuth(role: string, extra: Record<string, unknown> = {}) {
  const user = {
    id: 'database-user',
    clerkId: 'clerk-user',
    role,
    institutionId: role === 'SUPER_ADMIN' ? null : 'institution-a',
    isVerifiedTutor: false,
    ...extra,
  };
  return { role, user };
}

describe('POST /api/materials external video publication', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue(makeAuth('STUDENT'));
    mocks.authorizeMaterialUpload.mockReset().mockResolvedValue({ allowed: true, institutionId: 'institution-a', programmeId: 'programme-a' });
    mocks.rateLimit.mockReset().mockResolvedValue({ allowed: true });
    mocks.reserveDailyQuota.mockReset().mockResolvedValue({ allowed: true });
    mocks.releaseDailyQuota.mockReset().mockResolvedValue(undefined);
    mocks.tutorFindFirst.mockReset().mockResolvedValue({ id: 'verified-tutor' });
    mocks.transaction.material.create.mockReset().mockImplementation(({ data }) => ({ id: 'material-id', status: data.status }));
    mocks.transaction.materialSelectedStudent.createMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.transaction.tag.findFirst.mockReset().mockResolvedValue(null);
    mocks.transaction.tag.create.mockReset().mockResolvedValue({ id: 'tag-id' });
    mocks.transaction.materialTag.create.mockReset().mockResolvedValue({});
    mocks.transaction.securityAuditEvent.createMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transactionCallback.mockReset().mockImplementation((callback) => callback(mocks.transaction));
  });

  it('keeps student links pending review', async () => {
    const response = await POST(makeRequest());
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.status).toBe('PENDING_REVIEW');
    expect(mocks.transaction.material.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PENDING_REVIEW' }) }));
  });

  it.each(['LECTURER', 'ADMIN', 'SUPER_ADMIN'])('publishes authorized %s links immediately', async (role) => {
    mocks.getAuthUser.mockResolvedValue(makeAuth(role));
    mocks.authorizeMaterialUpload.mockResolvedValue({
      allowed: true,
      institutionId: role === 'SUPER_ADMIN' ? null : 'institution-a',
      programmeId: role === 'SUPER_ADMIN' ? null : 'programme-a',
    });

    const response = await POST(makeRequest(role));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.status).toBe('PUBLISHED');
    expect(mocks.transaction.material.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PUBLISHED' }) }));
  });

  it('auto-publishes a tutor link only after current verification and course assignment checks', async () => {
    mocks.getAuthUser.mockResolvedValue(makeAuth('TUTOR', { isVerifiedTutor: true }));
    const response = await POST(makeRequest('TUTOR'));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.status).toBe('PUBLISHED');
    expect(mocks.tutorFindFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 'database-user', institutionId: 'institution-a', isActive: true, isVerified: true }),
    }));
  });

  it('keeps unverified tutor links pending even when course authorization succeeds', async () => {
    mocks.getAuthUser.mockResolvedValue(makeAuth('TUTOR', { isVerifiedTutor: false }));
    const response = await POST(makeRequest('TUTOR'));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.status).toBe('PENDING_REVIEW');
    expect(mocks.tutorFindFirst).not.toHaveBeenCalled();
  });
});