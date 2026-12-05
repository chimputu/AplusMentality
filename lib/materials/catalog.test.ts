import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ materialFindMany: vi.fn(), downloadStatFindMany: vi.fn() }));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findMany: mocks.materialFindMany },
    materialDownloadStat: { findMany: mocks.downloadStatFindMany },
  },
}));

import { listVisibleMaterials } from './catalog';
import { materialListQuerySchema } from './schemas';

describe('visible materials catalog', () => {
  beforeEach(() => {
    mocks.materialFindMany.mockReset().mockResolvedValue([{
      id: 'public-material',
      title: 'Algebra revision',
      description: null,
      type: 'NOTES',
      visibility: 'PUBLIC',
      year: 2026,
      week: null,
      externalUrl: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      course: null,
      tags: [],
      files: [{ id: 'file-id', originalName: 'revision.pdf', mimeType: 'application/pdf', sizeBytes: BigInt(2048), version: 1 }],
      bookmarks: [],
    }]);
    mocks.downloadStatFindMany.mockReset().mockResolvedValue([]);
  });

  it('applies the text query and exposes only catalog-safe file metadata', async () => {
    const result = await listVisibleMaterials(null, materialListQuerySchema.parse({ q: 'algebra', page: 1, limit: 12 }));
    const where = JSON.stringify(mocks.materialFindMany.mock.calls[0][0].where);

    expect(where).toContain('algebra');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].file).toEqual({
      id: 'file-id',
      originalName: 'revision.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      version: 1,
    });
    expect(JSON.stringify(result.items[0])).not.toContain('objectKey');
  });
});