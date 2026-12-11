/**
 * Extract the most trustworthy client IP address from reverse-proxy headers.
 * Prefers Vercel's platform-set `x-vercel-forwarded-for`. For generic
 * `x-forwarded-for`, the FIRST segment is client-supplied (spoofable) and
 * proxies append after it — the LAST segment is the closest trusted hop.
 */
export function getTrustedClientIp(headers: Headers): string {
  const vercelIp = headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;

  const forwarded = headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean);
  if (forwarded && forwarded.length > 0) return forwarded[forwarded.length - 1];

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'unknown';
}
