/**
 * Extract the most trustworthy client IP address from reverse-proxy headers.
 * Prefers Vercel's platform-set `x-vercel-forwarded-for`, falling back to
 * `x-forwarded-for` / `x-real-ip`.
 */
export function getTrustedClientIp(headers: Headers): string {
  const vercelIp = headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;

  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'unknown';
}
