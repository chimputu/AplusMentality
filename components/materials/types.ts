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

export interface MaterialFiltersState {
  q: string;
  type: string;
  courseId: string;
  programmeId: string;
  year: string;
  tag: string;
  sort: 'recent' | 'downloads';
}

export const DEFAULT_MATERIAL_FILTERS: MaterialFiltersState = {
  q: '',
  type: '',
  courseId: '',
  programmeId: '',
  year: '',
  tag: '',
  sort: 'recent',
};