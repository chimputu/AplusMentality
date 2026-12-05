import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  materialFindFirst: vi.fn(),
  downloadStatUpsert: vi.fn(),
  createPrivateDownloadUrl: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findFirst: mocks.materialFindFirst },
    materialDownloadStat: { upsert: mocks.downloadStatUpsert },
  },
}));
vi.mock('@/lib/materials/storage', () => ({ createPrivateDownloadUrl: mocks.createPrivateDownloadUrl }));

import { GET } from './route';

const context = { params: Promise.resolve({ id: 'material-id' }) };

describe('scoped material downloads', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue(null);
    mocks.materialFindFirst.mockReset().mockResolvedValue(null);
    mocks.downloadStatUpsert.mockReset().mockResolvedValue({});
    mocks.createPrivateDownloadUrl.mockReset().mockResolvedValue('https://private-bucket.example/signed-file');
  });

  it('does not issue a URL for a student who cannot see the material', async () => {
    mocks.getAuthUser.mockResolvedValue({
      user: { id: 'database-student-a', clerkId: 'clerk-student-a', role: 'STUDENT', institutionId: 'institution-a' },
    });

    const response = await GET(new NextRequest('https://example.test/api/materials/material-id/download'), context);

    expect(response.status).toBe(404);
    const where = JSON.stringify(mocks.materialFindFirst.mock.calls[0][0].where);
    expect(where).toContain('clerk-student-a');
    expect(where).toContain('institution-a');
    expect(where).not.toContain('clerk-student-b');
    expect(mocks.createPrivateDownloadUrl).not.toHaveBeenCalled();
  });

  it('requires a completed clean file before signing a public download', async () => {
    mocks.materialFindFirst.mockResolvedValue({
      id: 'material-id',
      institutionId: null,
      files: [{ objectKey: 'materials/object', originalName: 'public-notes.pdf', mimeType: 'application/pdf' }],
    });

    const response = await GET(new NextRequest('https://example.test/api/materials/material-id/download'), context);
    const body = await response.json();
    const where = JSON.stringify(mocks.materialFindFirst.mock.calls[0][0].where);

    expect(response.status).toBe(200);
    expect(body.url).toBe('https://private-bucket.example/signed-file');
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(where).toContain('"visibility":"PUBLIC"');
    expect(where).toContain('"fileState":"CLEAN"');
    expect(where).toContain('"uploadState":"COMPLETED"');
    expect(mocks.createPrivateDownloadUrl).toHaveBeenCalledWith(
      'materials/object',
      'application/pdf',
      'public-notes.pdf',
      'attachment',
    );
    expect(mocks.downloadStatUpsert).toHaveBeenCalledOnce();
  });

  it('uses inline disposition only for supported preview formats and does not count previews as downloads', async () => {
    mocks.materialFindFirst.mockResolvedValue({
      id: 'material-id',
      institutionId: 'institution-a',
      files: [{ objectKey: 'materials/object', originalName: 'notes.pdf', mimeType: 'application/pdf' }],
    });

    const response = await GET(new NextRequest('https://example.test/api/materials/material-id/download?mode=preview'), context);

    expect(response.status).toBe(200);
    expect(mocks.createPrivateDownloadUrl).toHaveBeenCalledWith('materials/object', 'application/pdf', 'notes.pdf', 'inline');
    expect(mocks.downloadStatUpsert).not.toHaveBeenCalled();
  });

  it('keeps Office files download-only rather than exposing them to external viewers', async () => {
    mocks.materialFindFirst.mockResolvedValue({
      id: 'material-id',
      institutionId: 'institution-a',
      files: [{ objectKey: 'materials/object', originalName: 'notes.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }],
    });

    const response = await GET(new NextRequest('https://example.test/api/materials/material-id/download?mode=preview'), context);

    expect(response.status).toBe(406);
    expect(mocks.createPrivateDownloadUrl).not.toHaveBeenCalled();
  });
});