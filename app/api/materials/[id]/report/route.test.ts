import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  materialFindFirst: vi.fn(),
  reportLimiter: vi.fn(),
  transactionCallback: vi.fn(),
  transaction: {
    materialReport: { create: vi.fn() },
    securityAuditEvent: { createMany: vi.fn() },
  },
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findFirst: mocks.materialFindFirst },
    $transaction: mocks.transactionCallback,
  },
}));
vi.mock('@/lib/rate-limit', () => ({ createRateLimit: () => mocks.reportLimiter }));

import { POST } from './route';

const context = { params: Promise.resolve({ id: 'public-material' }) };

describe('POST /api/materials/[id]/report', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      user: { id: 'database-student-a', clerkId: 'clerk-student-a', role: 'STUDENT', institutionId: 'institution-a' },
    });
    mocks.materialFindFirst.mockReset().mockResolvedValue({ id: 'public-material', institutionId: 'institution-a' });
    mocks.reportLimiter.mockReset().mockResolvedValue({ allowed: true });
    mocks.transaction.materialReport.create.mockReset().mockResolvedValue({ id: 'report-id', status: 'OPEN', createdAt: new Date('2026-01-01T00:00:00.000Z') });
    mocks.transaction.securityAuditEvent.createMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transactionCallback.mockReset().mockImplementation((callback) => callback(mocks.transaction));
  });

  it('creates a scoped reader report and audits only IDs', async () => {
    const response = await POST(new NextRequest('https://example.test/api/materials/public-material/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'COPYRIGHT', details: 'Please review this course handout.' }),
    }), context);
    const where = JSON.stringify(mocks.materialFindFirst.mock.calls[0][0].where);
    const auditData = mocks.transaction.securityAuditEvent.createMany.mock.calls[0][0].data[0];

    expect(response.status).toBe(201);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(where).toContain('clerk-student-a');
    expect(where).toContain('institution-a');
    expect(mocks.transaction.materialReport.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ reporterId: 'clerk-student-a', reason: 'COPYRIGHT' }),
    }));
    expect(auditData).toEqual(expect.objectContaining({ action: 'material.report.created', entityType: 'material_report', entityId: 'report-id' }));
    expect(JSON.stringify(auditData)).not.toContain('course handout');
  });

  it('does not disclose or accept reports for an inaccessible material', async () => {
    mocks.materialFindFirst.mockResolvedValue(null);
    const response = await POST(new NextRequest('https://example.test/api/materials/private-material/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'OTHER' }),
    }), { params: Promise.resolve({ id: 'private-material' }) });

    expect(response.status).toBe(404);
    expect(mocks.transaction.materialReport.create).not.toHaveBeenCalled();
  });
});