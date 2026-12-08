import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ getAuthUser: vi.fn(), materialFindMany: vi.fn() }));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({ prisma: { material: { findMany: mocks.materialFindMany } } }));

import { GET } from './route';

describe('GET /api/materials/moderation', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'ADMIN',
      user: { id: 'database-admin', clerkId: 'clerk-admin', role: 'ADMIN', institutionId: 'institution-a' },
    });
    mocks.materialFindMany.mockReset().mockResolvedValue([]);
  });

  it('returns no-store results constrained to the administrator institution', async () => {
    const response = await GET(new NextRequest('https://example.test/api/materials/moderation?status=PENDING_REVIEW'));
    const query = JSON.stringify(mocks.materialFindMany.mock.calls[0][0].where);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(query).toContain('institution-a');
    expect(query).toContain('PENDING_REVIEW');
  });

  it('rejects institution scope overrides and missing explicit Super Admin scope', async () => {
    const adminOverride = await GET(new NextRequest('https://example.test/api/materials/moderation?scope=global'));
    expect(adminOverride.status).toBe(403);
    expect(mocks.materialFindMany).not.toHaveBeenCalled();

    mocks.getAuthUser.mockResolvedValueOnce({
      role: 'SUPER_ADMIN',
      user: { id: 'database-super', clerkId: 'clerk-super', role: 'SUPER_ADMIN', institutionId: null },
    });
    const missingSuperScope = await GET(new NextRequest('https://example.test/api/materials/moderation'));
    expect(missingSuperScope.status).toBe(403);
    expect(mocks.materialFindMany).not.toHaveBeenCalled();
  });

  it('binds lecturer queues to their own institution and course ownership', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({
      role: 'LECTURER',
      user: { id: 'database-lecturer', clerkId: 'clerk-lecturer', role: 'LECTURER', institutionId: 'institution-a' },
    });
    await GET(new NextRequest('https://example.test/api/materials/moderation'));
    const query = JSON.stringify(mocks.materialFindMany.mock.calls[0][0].where);

    expect(query).toContain('institution-a');
    expect(query).toContain('clerk-lecturer');
  });
});