import { prisma } from '@/lib/prisma';
import { getAllowlistedEmbedUrl, materialListQuerySchema } from '@/lib/materials/schemas';
import { buildMaterialListWhere, type MaterialReader } from '@/lib/materials/visibility';

export type MaterialListFilters = ReturnType<typeof materialListQuerySchema.parse>;

export interface MaterialCatalogItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  visibility: string;
  year: number | null;
  week: number | null;
  externalUrl: string | null;
  createdAt: string;
  course: { id: string; code: string; title: string } | null;
  tags: Array<{ id: string; name: string }>;
  file: { id: string; originalName: string; mimeType: string; sizeBytes: number; version: number } | null;
  isBookmarked: boolean;
  downloadCount: number;
}

export async function listVisibleMaterials(reader: MaterialReader, filters: MaterialListFilters) {
  const where = buildMaterialListWhere(reader, { ...filters, query: filters.q });
  const sortByDownloads = filters.sort === 'downloads';
  const rows = await prisma.material.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: sortByDownloads ? 0 : (filters.page - 1) * filters.limit,
    take: sortByDownloads ? 1000 : filters.limit,
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      visibility: true,
      year: true,
      week: true,
      externalUrl: true,
      createdAt: true,
      course: { select: { id: true, code: true, title: true } },
      tags: { select: { tag: { select: { id: true, name: true } } } },
      files: {
        where: { fileState: 'CLEAN', uploadState: 'COMPLETED' },
        orderBy: { version: 'desc' },
        take: 1,
        select: { id: true, originalName: true, mimeType: true, sizeBytes: true, version: true },
      },
      bookmarks: {
        where: { userId: reader?.clerkId ?? '' },
        select: { id: true },
        take: 1,
      },
    },
  });

  const downloadCounts = new Map<string, number>();
  if (sortByDownloads && rows.length) {
    const stats = await prisma.materialDownloadStat.findMany({
      where: {
        materialId: { in: rows.map((row) => row.id) },
        day: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      select: { materialId: true, count: true },
    });
    for (const stat of stats) downloadCounts.set(stat.materialId, (downloadCounts.get(stat.materialId) ?? 0) + stat.count);
  }

  const items: MaterialCatalogItem[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    visibility: row.visibility,
    year: row.year,
    week: row.week,
    externalUrl: row.externalUrl ? getAllowlistedEmbedUrl(row.externalUrl) : null,
    createdAt: row.createdAt.toISOString(),
    course: row.course,
    tags: row.tags.map(({ tag }) => tag),
    file: row.files[0] ? {
      ...row.files[0],
      sizeBytes: Number(row.files[0].sizeBytes),
    } : null,
    isBookmarked: row.bookmarks.length > 0,
    downloadCount: downloadCounts.get(row.id) ?? 0,
  }));

  if (sortByDownloads) {
    items.sort((left, right) => right.downloadCount - left.downloadCount || right.createdAt.localeCompare(left.createdAt));
  }

  const offset = (filters.page - 1) * filters.limit;
  const pagedItems = sortByDownloads ? items.slice(offset, offset + filters.limit) : items;
  return { items: pagedItems, page: filters.page, limit: filters.limit };
}