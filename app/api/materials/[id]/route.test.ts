import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  materialFindUnique: vi.fn(),
  materialUpdateMany: vi.fn(),
  materialFindUniqueOrThrow: vi.fn(),
  materialFileUpdateMany: vi.fn(),
  materialTagDeleteMany: vi.fn(),
  tagFindFirst: vi.fn(),
  tagCreate: vi.fn(),
  materialTagCreate: vi.fn(),
  auditCreateMany: vi.fn(),
  transaction: vi.fn(),
  abortPrivateMultipartUpload: vi.fn(),
  deletePrivateObject: vi.fn(),
  releaseMaterialStorage: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findUnique: mocks.materialFindUnique },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/rate-limit', () => ({ releaseMaterialStorage: mocks.releaseMaterialStorage }));
vi.mock('@/lib/materials/storage', () => ({
  abortPrivateMultipartUpload: mocks.abortPrivateMultipartUpload,
  deletePrivateObject: mocks.deletePrivateObject,
}));

import { DELETE, PATCH } from './route';

function makeTransaction() {
  return {
    material: { updateMany: mocks.materialUpdateMany, findUniqueOrThrow: mocks.materialFindUniqueOrThrow },
    materialFile: { updateMany: mocks.materialFileUpdateMany },
    materialTag: { deleteMany: mocks.materialTagDeleteMany, create: mocks.materialTagCreate },
    tag: { findFirst: mocks.tagFindFirst, create: mocks.tagCreate },
    securityAuditEvent: { createMany: mocks.auditCreateMany },
  };
}

const context = { params: Promise.resolve({ id: 'material-id' }) };

describe('material owner edit and withdrawal routes', () => {
  beforeEach(() => {
    vi.stubEnv('CLOUDFLARE_R2_ACCOUNT_ID', '');
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'clerk-student-a',
      user: { id: 'database-student-a', clerkId: 'clerk-student-a', role: 'STUDENT', institutionId: 'institution-a' },
    });
    mocks.materialFindUnique.mockReset().mockResolvedValue({
      id: 'material-id',
      uploaderId: 'clerk-student-a',
      institutionId: 'institution-a',
      status: 'PENDING_REVIEW',
      deletedAt: null,
      files: [],
    });
    mocks.materialUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.materialFindUniqueOrThrow.mockReset().mockResolvedValue({ id: 'material-id', title: 'Updated notes', status: 'PENDING_REVIEW' });
    mocks.materialFileUpdateMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.materialTagDeleteMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.tagFindFirst.mockReset().mockResolvedValue(null);
    mocks.tagCreate.mockReset().mockResolvedValue({ id: 'tag-id' });
    mocks.materialTagCreate.mockReset();
    mocks.auditCreateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.mockReset().mockImplementation((callback) => callback(makeTransaction()));
    mocks.abortPrivateMultipartUpload.mockReset().mockResolvedValue(undefined);
    mocks.deletePrivateObject.mockReset().mockResolvedValue(undefined);
    mocks.releaseMaterialStorage.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => vi.unstubAllEnvs());

  it('hides another student’s material for both edits and withdrawals', async () => {
    mocks.materialFindUnique.mockResolvedValue({
      id: 'material-id',
      uploaderId: 'clerk-student-b',
      institutionId: 'institution-a',
      status: 'PENDING_REVIEW',
      deletedAt: null,
      files: [],
    });

    const edit = await PATCH(new NextRequest('http://localhost/api/materials/material-id', {
      method: 'PATCH',
      body: JSON.stringify({ title: 'Changed title' }),
    }), context);
    const withdraw = await DELETE(new Request('http://localhost/api/materials/material-id'), context);

    expect(edit.status).toBe(404);
    expect(withdraw.status).toBe(404);
    expect(mocks.abortPrivateMultipartUpload).not.toHaveBeenCalled();
    expect(mocks.deletePrivateObject).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('fails closed when the owner’s current institution differs from the material tenant', async () => {
    mocks.materialFindUnique.mockResolvedValue({
      id: 'material-id',
      uploaderId: 'clerk-student-a',
      institutionId: 'institution-b',
      status: 'PENDING_REVIEW',
      deletedAt: null,
      files: [],
    });

    const response = await PATCH(new NextRequest('http://localhost/api/materials/material-id', {
      method: 'PATCH',
      body: JSON.stringify({ title: 'Changed title' }),
    }), context);

    expect(response.status).toBe(404);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('conditionally updates pending metadata under the owner and tenant scope', async () => {
    const response = await PATCH(new NextRequest('http://localhost/api/materials/material-id', {
      method: 'PATCH',
      body: JSON.stringify({ title: 'Updated notes', tags: ['Revision'] }),
    }), context);

    expect(response.status).toBe(200);
    expect(mocks.materialUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        uploaderId: 'clerk-student-a',
        institutionId: 'institution-a',
        status: 'PENDING_REVIEW',
      }),
    }));
    expect(mocks.materialTagCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: { materialId: 'material-id', tagId: 'tag-id', institutionId: 'institution-a' },
    }));
  });

  it('archives pending materials before deleting their private objects and audits the withdrawal', async () => {
    mocks.materialFindUnique.mockResolvedValue({
      id: 'material-id',
      uploaderId: 'clerk-student-a',
      institutionId: 'institution-a',
      status: 'PENDING_REVIEW',
      deletedAt: null,
      files: [{
        id: 'file-id',
        objectKey: 'materials/object',
        multipartUploadId: null,
        uploadState: 'COMPLETED',
        sizeBytes: BigInt(1024),
        createdAt: new Date(),
      }],
    });

    const response = await DELETE(new Request('http://localhost/api/materials/material-id'), context);

    expect(response.status).toBe(200);
    expect(mocks.deletePrivateObject).toHaveBeenCalledWith('materials/object');
    expect(mocks.auditCreateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({ action: 'material.deleted', entityId: 'material-id' })],
    }));
  });
});