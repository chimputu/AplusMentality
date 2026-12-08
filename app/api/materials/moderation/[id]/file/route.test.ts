import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ getAuthUser: vi.fn(), materialFindFirst: vi.fn(), createPrivateDownloadUrl: vi.fn() }));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({ prisma: { material: { findFirst: mocks.materialFindFirst } } }));
vi.mock('@/lib/materials/storage', () => ({ createPrivateDownloadUrl: mocks.createPrivateDownloadUrl }));

import { GET } from './route';

const context = { params: Promise.resolve({ id: 'material-id' }) };

describe('moderator review file access', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'ADMIN',
      user: { id: 'database-admin', clerkId: 'clerk-admin', role: 'ADMIN', institutionId: 'institution-a' },
    });
    mocks.materialFindFirst.mockReset().mockResolvedValue({
      uploader: { role: 'STUDENT' },
      files: [{ objectKey: 'quarantine/object', originalName: 'notes.pdf', mimeType: 'application/pdf' }],
    });
    mocks.createPrivateDownloadUrl.mockReset().mockResolvedValue('https://private-bucket.example/file');
  });

  it('redirects only to a short-lived URL for a clean file in the moderator scope', async () => {
    const response = await GET(new NextRequest('https://example.test/api/materials/moderation/material-id/file'), context);
    const query = mocks.materialFindFirst.mock.calls[0][0];
    const scope = JSON.stringify(query.where);
    const fileFilter = JSON.stringify(query.select.files.where);

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://private-bucket.example/file');
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(scope).toContain('institution-a');
    expect(fileFilter).toContain('CLEAN');
    expect(fileFilter).toContain('COMPLETED');
    expect(mocks.createPrivateDownloadUrl).toHaveBeenCalledWith('quarantine/object', 'application/pdf', 'notes.pdf', 'inline');
  });

  it('hides files outside the moderator scope and refuses missing clean versions', async () => {
    mocks.materialFindFirst.mockResolvedValueOnce(null);
    const inaccessible = await GET(new NextRequest('https://example.test/api/materials/moderation/material-id/file'), context);
    expect(inaccessible.status).toBe(404);

    mocks.materialFindFirst.mockResolvedValueOnce({ uploader: { role: 'STUDENT' }, files: [] });
    const quarantined = await GET(new NextRequest('https://example.test/api/materials/moderation/material-id/file'), context);
    expect(quarantined.status).toBe(404);
    expect(mocks.createPrivateDownloadUrl).not.toHaveBeenCalled();
  });
});