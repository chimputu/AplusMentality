import type { LogCategory, LogStatus, Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * Server-only activity logger for login tracking & user activity monitoring.
 *
 * `recordActivityLog` is deliberately non-throwing: any failure is logged to
 * the server console and swallowed so auditing can never crash auth or core
 * workflows. Callers may `await` it (ordering) or fire-and-forget with
 * `void recordActivityLog(...)`.
 *
 * `userId` is the Prisma `User.id` (NOT the Clerk ID) — resolve Clerk IDs to
 * DB users before calling. `universityId` is the `University.id` of the
 * subject user (null for platform-level SUPER_ADMINs). `userRole` is a
 * snapshot of the subject's role at event time (e.g. 'STUDENT', 'ADMIN').
 */

export interface ActivityRequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
  location: string | null;
}

export interface RecordActivityInput {
  userId: string;
  universityId?: string | null;
  userRole: string;
  category: LogCategory;
  action: string;
  status?: LogStatus;
  /** Full Request, its Headers, or any header-like object with `get()`. */
  request?: { headers: Headers } | Headers | { get(name: string): string | null } | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  location?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown> | null;
}

type HeaderLike = { get(name: string): string | null };

function toHeaderLike(
  request: RecordActivityInput['request'],
): HeaderLike | null {
  if (!request) return null;
  if ('headers' in request) return request.headers as HeaderLike;
  return request as HeaderLike;
}

function decodeHeaderValue(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

/** Extract IP / user-agent / geo location from request headers. */
export function extractRequestMeta(
  request: RecordActivityInput['request'],
): ActivityRequestMeta {
  const headers = toHeaderLike(request);
  if (!headers) return { ipAddress: null, userAgent: null, location: null };

  const forwardedFor = headers.get('x-forwarded-for');
  const ipAddress =
    (forwardedFor ? forwardedFor.split(',')[0]?.trim() : null) ||
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    null;

  const userAgent = headers.get('user-agent');

  const city = headers.get('x-vercel-ip-city');
  const country = headers.get('x-vercel-ip-country');
  const region = headers.get('x-vercel-ip-country-region');
  const locationParts = [
    city ? decodeHeaderValue(city) : null,
    region ? decodeHeaderValue(region) : null,
    country ? decodeHeaderValue(country) : null,
  ].filter(Boolean);
  const location = locationParts.length > 0 ? locationParts.join(', ') : null;

  return { ipAddress, userAgent, location };
}

const SENSITIVE_KEY_PATTERN =
  /password|passwd|pwd|token|secret|authorization|cookie|api[-_]?key|private[-_]?key|session[-_]?id/i;

/** Deep-copy metadata, dropping any key that looks like a credential. */
export function sanitizeActivityMetadata(
  value: unknown,
): Prisma.InputJsonValue | undefined {
  if (value === null || value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeActivityMetadata(item)) as Prisma.InputJsonValue;
  }
  if (typeof value === 'object') {
    const out: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) continue;
      const sanitized = sanitizeActivityMetadata(entry);
      if (sanitized !== undefined) out[key] = sanitized;
    }
    return out;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

/**
 * Write one activity/login event. Never throws.
 * On successful AUTH_LOGIN rows it also refreshes the subject user's
 * `lastLoginAt` / `lastLoginIp` / `lastLoginUserAgent` / `loginCount`.
 */
export async function recordActivityLog(input: RecordActivityInput): Promise<void> {
  try {
    const meta = extractRequestMeta(input.request);
    const status = input.status ?? 'SUCCESS';

    await prisma.userActivityLog.create({
      data: {
        userId: input.userId,
        universityId: input.universityId ?? null,
        userRole: input.userRole,
        category: input.category,
        action: input.action,
        status,
        ipAddress: input.ipAddress ?? meta.ipAddress,
        userAgent: input.userAgent ?? meta.userAgent,
        location: input.location ?? meta.location,
        resourceType: input.resourceType ?? null,
        resourceId: input.resourceId ?? null,
        metadata: sanitizeActivityMetadata(input.metadata),
      },
    });

    if (input.category === 'AUTH_LOGIN' && status === 'SUCCESS') {
      const ip = input.ipAddress ?? meta.ipAddress;
      const userAgent = input.userAgent ?? meta.userAgent;
      await prisma.user.update({
        where: { id: input.userId },
        data: {
          lastLoginAt: new Date(),
          // Only overwrite when the source actually has them (e.g. Clerk
          // webhooks carry no end-user IP/UA — never clobber with null).
          ...(ip ? { lastLoginIp: ip } : {}),
          ...(userAgent ? { lastLoginUserAgent: userAgent } : {}),
          loginCount: { increment: 1 },
        },
      });
    }
  } catch (error) {
    console.error('[audit-logger] failed to record activity log', {
      category: input.category,
      action: input.action,
      userId: input.userId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
