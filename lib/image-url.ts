/**
 * Whether a URL can be rendered through next/image without throwing.
 *
 * next/image throws ("Invalid src prop ... hostname is not configured")
 * during render — including SSR of client components — when the src is a
 * remote URL whose host is not in `images.remotePatterns` (next.config.ts),
 * or a blob:/data: URL. That throw crashes the whole route segment.
 *
 * Keep NEXT_IMAGE_HOSTS in sync with `images.remotePatterns` in next.config.ts.
 * For every other URL, render a plain <img> instead (see TutorAvatar /
 * TutorImageUploader) so arbitrary stored avatar URLs can never crash a page.
 */
const NEXT_IMAGE_HOSTS = new Set([
  'img.clerk.com',
  'res.cloudinary.com',
  'images.unsplash.com',
  'encrypted-tbn0.gstatic.com',
  'img.youtube.com',
]);

export function isNextOptimizableImageUrl(src: string | null | undefined): boolean {
  if (!src) return false;
  // Local public assets (e.g. /logo.png) are always optimizable.
  if (src.startsWith('/')) return true;
  // blob:/data: previews must use a plain <img>.
  if (src.startsWith('blob:') || src.startsWith('data:')) return false;
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && NEXT_IMAGE_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}
