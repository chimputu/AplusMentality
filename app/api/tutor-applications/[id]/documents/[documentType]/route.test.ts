import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findUnique: vi.fn(),
  privateDownloadUrl: vi.fn(),
  publicUrl: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    tutorApplication: { findUnique: mocks.findUnique },
  },
}));
vi.mock('@/lib/cloudinary', () => ({
  default: {
    utils: { private_download_url: mocks.privateDownloadUrl },
    url: mocks.publicUrl,
  },
}));

import { GET } from './route';

function makeApplication(overrides: Record<string, unknown> = {}) {
  return {
    id: 'app-1',
    userId: 'applicant-1',
    institutionId: 'inst-1',
    cvUrl: null,
    cvPublicId: 'tutor-applications/applicant-1/cv/doc-pdf',
    profilePhotoUrl: null,
    profilePhotoPublicId: 'tutor-applications/applicant-1/identity/profile-photo/photo-jpg',
    nrcFrontUrl: null,
    nrcFrontPublicId: 'tutor-applications/applicant-1/identity/nrc-front/front-png',
    nrcBackUrl: null,
    nrcBackPublicId: 'tutor-applications/applicant-1/identity/nrc-back/back-png',
    grade12ResultsUrl: null,
    grade12ResultsPublicId: null,
    academicRecordsUrl: null,
    academicRecordsPublicId: null,
    ...overrides,
  };
}

function invoke(id: string, documentType: string) {
  const req = new NextRequest(`http://localhost:3000/api/tutor-applications/${id}/documents/${documentType}`);
  return GET(req, { params: Promise.resolve({ id, documentType }) });
}

describe('GET /api/tutor-applications/[id]/documents/[documentType]', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.privateDownloadUrl.mockReturnValue('https://api.cloudinary.com/v1_1/demo/image/download?signed=1');
    mocks.publicUrl.mockReturnValue('https://res.cloudinary.com/demo/image/upload/legacy');
    mocks.findUnique.mockResolvedValue(makeApplication());
  });

  it('rejects unauthenticated requests with 401 and no-store headers', async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    const res = await invoke('app-1', 'nrc-front');
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it('rejects invalid document types with 400', async () => {
    mocks.getAuthUser.mockResolvedValue({
      user: { id: 'applicant-1', role: 'STUDENT', institutionId: 'inst-1' },
    });

    const res = await invoke('app-1', 'passport');
    expect(res.status).toBe(400);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it('allows the applicant owner, same-institution ADMIN, and SUPER_ADMIN to receive a short-lived 302 redirect', async () => {
    const allowedUsers = [
      { id: 'applicant-1', role: 'STUDENT', institutionId: 'inst-1' },
      { id: 'admin-1', role: 'ADMIN', institutionId: 'inst-1' },
      { id: 'super-1', role: 'SUPER_ADMIN', institutionId: null },
    ];

    for (const user of allowedUsers) {
      mocks.getAuthUser.mockResolvedValueOnce({ user });
      const res = await invoke('app-1', 'nrc-front');
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('https://api.cloudinary.com/v1_1/demo/image/download?signed=1');
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    }
  });

  it('denies cross-institution ADMIN, unassigned ADMIN, and other students without minting a signed URL', async () => {
    const deniedUsers = [
      { id: 'admin-other', role: 'ADMIN', institutionId: 'inst-2' },
      { id: 'admin-unassigned', role: 'ADMIN', institutionId: null },
      { id: 'other-student', role: 'STUDENT', institutionId: 'inst-1' },
      { id: 'lecturer-1', role: 'LECTURER', institutionId: 'inst-1' },
    ];

    for (const user of deniedUsers) {
      mocks.getAuthUser.mockResolvedValueOnce({ user });
      const res = await invoke('app-1', 'nrc-front');
      expect(res.status).toBe(404);
    }

    expect(mocks.privateDownloadUrl).not.toHaveBeenCalled();
  });

  it('returns 404 when the stored publicId does not belong to the applicant', async () => {
    mocks.getAuthUser.mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN', institutionId: 'inst-1' },
    });
    mocks.findUnique.mockResolvedValue(
      makeApplication({
        nrcFrontPublicId: 'tutor-applications/other-user/identity/nrc-front/front-png',
      }),
    );

    const res = await invoke('app-1', 'nrc-front');
    expect(res.status).toBe(404);
    expect(mocks.privateDownloadUrl).not.toHaveBeenCalled();
  });

  it('streams same-origin with Content-Disposition: inline and SAMEORIGIN when ?inline=1 is requested', async () => {
    mocks.getAuthUser.mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN', institutionId: 'inst-1' },
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('%PDF-1.4 sample', {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      }),
    );

    const req = new NextRequest('http://localhost:3000/api/tutor-applications/app-1/documents/cv?inline=1');
    const res = await GET(req, { params: Promise.resolve({ id: 'app-1', documentType: 'cv' }) });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('content-disposition')).toBe('inline');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(fetchSpy).toHaveBeenCalledWith('https://api.cloudinary.com/v1_1/demo/image/download?signed=1');
    fetchSpy.mockRestore();
  });
});
