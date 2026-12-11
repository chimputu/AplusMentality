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

const MATERIAL_SELECT = {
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
} as const;

export async function listVisibleMaterials(reader: MaterialReader, filters: MaterialListFilters) {
  const where = buildMaterialListWhere(reader, { ...filters, query: filters.q });
  const sortByDownloads = filters.sort === 'downloads';
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const offset = (filters.page - 1) * filters.limit;

  // Downloads sort: aggregate in the DB over ALL matching materials (not just
  // the 1,000 most recent), then hydrate only the requested page.
  let rankedIds: string[] = [];
  const downloadCounts = new Map<string, number>();
  if (sortByDownloads) {
    const cap = Math.min(offset + filters.limit, 500);
    const grouped = await prisma.materialDownloadStat.groupBy({
      by: ['materialId'],
      where: { day: { gte: since }, material: where },
      _sum: { count: true },
      orderBy: { _sum: { count: 'desc' } },
      take: cap,
    });
    rankedIds = grouped.map((g) => g.materialId);
    for (const g of grouped) downloadCounts.set(g.materialId, g._sum.count ?? 0);
  }

  const rows = sortByDownloads
    ? rankedIds.length
      ? await prisma.material.findMany({
          where: { AND: [where, { id: { in: rankedIds } }] },
          select: {
            ...MATERIAL_SELECT,
            bookmarks: {
              where: { userId: reader?.clerkId ?? '' },
              select: { id: true },
              take: 1,
            },
          },
        })
      : []
    : await prisma.material.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: filters.limit,
        select: {
          ...MATERIAL_SELECT,
          bookmarks: {
            where: { userId: reader?.clerkId ?? '' },
            select: { id: true },
            take: 1,
          },
        },
      });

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
    const rank = new Map(rankedIds.map((id, i) => [id, i]));
    items.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    return { items: items.slice(offset, offset + filters.limit), page: filters.page, limit: filters.limit };
  }
  return { items, page: filters.page, limit: filters.limit };
}
