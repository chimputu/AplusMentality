// Blog & higher-education news taxonomy shared by public pages, admin
// publishing forms, and API routes. Stored category keys are stable;
// labels are display-only.
export const BLOG_CATEGORIES = [
  { key: 'HELSB', label: 'HELSB' },
  { key: 'HEA', label: 'HEA' },
  { key: 'UNIVERSITIES', label: 'Universities' },
  { key: 'PLATFORM_UPDATES', label: 'Platform Updates' },
] as const;

export type BlogCategoryKey = (typeof BLOG_CATEGORIES)[number]['key'];

export const BLOG_CATEGORY_KEYS: BlogCategoryKey[] = BLOG_CATEGORIES.map((c) => c.key);

export function isBlogCategoryKey(value: string): value is BlogCategoryKey {
  return (BLOG_CATEGORY_KEYS as string[]).includes(value);
}

export function blogCategoryLabel(key: string): string {
  return BLOG_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

/** Official source pages for the tutoring/loan/news aggregations. */
export const OFFICIAL_BLOG_SOURCES = {
  helsbNews: 'https://helsb.gov.zm/news',
  helsbAwardLists: 'https://helsb.gov.zm/loans/award-lists',
  heaNews: 'https://hea.org.zm/hea-news/',
} as const;

export function slugifyBlogTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
