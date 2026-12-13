import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { OFFICIAL_BLOG_SOURCES } from '@/lib/blog';

// POST /api/blog/refresh — admin-only reachability check for the official
// HELSB / HEA source pages behind /blog posts. This never publishes
// anything automatically: editors review the sources and publish manually
// via the dashboard (a full RSS/scrape pipeline is intentionally out of
// scope until the official feeds are confirmed stable).
const SOURCES = [
  { label: 'HELSB News', url: OFFICIAL_BLOG_SOURCES.helsbNews },
  { label: 'HELSB Award Lists', url: OFFICIAL_BLOG_SOURCES.helsbAwardLists },
  { label: 'HEA News', url: OFFICIAL_BLOG_SOURCES.heaNews },
] as const;

export async function POST() {
  const auth = await getAuthUser();
  if (!auth || (auth.role !== 'SUPER_ADMIN' && auth.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sources = await Promise.all(
    SOURCES.map(async (source) => {
      try {
        const res = await fetch(source.url, {
          method: 'GET',
          headers: { 'User-Agent': 'AplusMentality-BlogRefresh/1.0' },
          signal: AbortSignal.timeout(10000),
          cache: 'no-store',
        });
        // Drain a small slice so the connection is exercised, then release.
        await res.body?.cancel().catch(() => undefined);
        return { label: source.label, url: source.url, ok: res.ok, status: res.status };
      } catch {
        return { label: source.label, url: source.url, ok: false, status: null as number | null };
      }
    }),
  );

  return NextResponse.json({ sources, checkedAt: new Date().toISOString() });
}
