import type {
  LogCategory,
  LogStatus,
  Prisma,
  Role,
} from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { parseUserAgent } from '@/lib/monitoring/user-agent';

/**
 * Server-side scoped queries for Login Tracking & Activity Monitoring.
 *
 * Role model in this codebase (see lib/auth/role-guards.ts):
 * - `SUPER_ADMIN` = platform admin — all universities, all roles.
 * - `ADMIN`       = university admin — locked to their own `institutionId`,
 *   subordinate roles only (LECTURER / TUTOR / STUDENT). The monitoring spec
 *   calls this role "UNIVERSITY_ADMIN"; filters accepting that literal are
 *   normalized to `ADMIN` here.
 * - everyone else has no monitoring access (403).
 */

export class MonitoringScopeError extends Error {
  readonly status = 403;
  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'MonitoringScopeError';
  }
}

export class MonitoringValidationError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'MonitoringValidationError';
  }
}

export class MonitoringNotFoundError extends Error {
  readonly status = 404;
  constructor(message = 'User not found') {
    super(message);
    this.name = 'MonitoringNotFoundError';
  }
}

export interface MonitoringActor {
  /** Prisma User.id */
  id: string;
  role: Role;
  /** University (Institution) id; null only for SUPER_ADMIN. */
  institutionId: string | null;
}

export const SUBORDINATE_ROLES: Role[] = ['LECTURER', 'TUTOR', 'STUDENT'];
const ALL_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'];
const LOG_CATEGORIES: LogCategory[] = [
  'AUTH_LOGIN',
  'AUTH_LOGOUT',
  'AUTH_FAILED',
  'SESSION_REVOKED',
  'ROLE_CHANGE',
  'CONTENT_UPLOAD',
  'ASSESSMENT_ACTIVITY',
  'ADMIN_ACTION',
  'SECURITY_ALERT',
];
const LOG_STATUSES: LogStatus[] = ['SUCCESS', 'FAILED', 'WARNING'];
const AUTH_CATEGORIES: LogCategory[] = [
  'AUTH_LOGIN',
  'AUTH_LOGOUT',
  'AUTH_FAILED',
  'SESSION_REVOKED',
];

export function normalizeRoleParam(raw: string | null | undefined): Role | null {
  if (!raw) return null;
  const value = raw.toUpperCase();
  if (value === 'UNIVERSITY_ADMIN') return 'ADMIN';
  return (ALL_ROLES as string[]).includes(value) ? (value as Role) : null;
}

export interface LogFilters {
  universityId?: string | null;
  role?: string | null;
  category?: string | null;
  status?: string | null;
  search?: string | null;
  from?: string | Date | null;
  to?: string | Date | null;
  /** Restrict to auth events only (per-user "Login History Only" view). */
  loginOnly?: boolean;
}

function assertAdminScope(actor: MonitoringActor): string {
  if (actor.role === 'SUPER_ADMIN') return actor.institutionId ?? '';
  if (actor.role === 'ADMIN') {
    if (!actor.institutionId) {
      throw new MonitoringScopeError('Institution scope required');
    }
    return actor.institutionId;
  }
  throw new MonitoringScopeError('Forbidden');
}

function parseDate(value: string | Date | null | undefined, label: string): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new MonitoringValidationError(`Invalid ${label} date`);
  }
  return date;
}

function buildDateRange(filters: LogFilters): Prisma.DateTimeFilter | undefined {
  const from = parseDate(filters.from, 'from');
  const to = parseDate(filters.to, 'to');
  if (from && to && from > to) {
    throw new MonitoringValidationError('`from` must be before `to`');
  }
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: from } : {}),
    ...(to ? { lte: to } : {}),
  };
}

/**
 * Scope guard for UserActivityLog queries. SUPER_ADMIN may optionally filter
 * by university/role; a university ADMIN (Role.ADMIN) is hard-locked to their
 * own institution and subordinate roles — any attempt to widen the scope
 * (another universityId, SUPER_ADMIN/ADMIN role) is rejected with 403.
 */
export function buildLogScopeWhere(
  actor: MonitoringActor,
  filters: LogFilters = {},
): Prisma.UserActivityLogWhereInput {
  const where: Prisma.UserActivityLogWhereInput = {};

  if (actor.role === 'SUPER_ADMIN') {
    if (filters.universityId) where.universityId = filters.universityId;
    if (filters.role) {
      const role = normalizeRoleParam(filters.role);
      if (!role) throw new MonitoringValidationError(`Unknown role: ${filters.role}`);
      where.userRole = role;
    }
  } else if (actor.role === 'ADMIN') {
    const institutionId = assertAdminScope(actor);
    if (filters.universityId && filters.universityId !== institutionId) {
      throw new MonitoringScopeError('University admins can only view their own university');
    }
    where.universityId = institutionId;
    if (filters.role) {
      const role = normalizeRoleParam(filters.role);
      if (!role) throw new MonitoringValidationError(`Unknown role: ${filters.role}`);
      if (!SUBORDINATE_ROLES.includes(role)) {
        throw new MonitoringScopeError('University admins can only view subordinate roles');
      }
      where.userRole = role;
    } else {
      where.userRole = { in: SUBORDINATE_ROLES };
    }
  } else {
    throw new MonitoringScopeError('Forbidden');
  }

  if (filters.category) {
    const category = filters.category.toUpperCase() as LogCategory;
    if (!LOG_CATEGORIES.includes(category)) {
      throw new MonitoringValidationError(`Unknown category: ${filters.category}`);
    }
    where.category = category;
  } else if (filters.loginOnly) {
    where.category = { in: AUTH_CATEGORIES };
  }

  if (filters.status) {
    const status = filters.status.toUpperCase() as LogStatus;
    if (!LOG_STATUSES.includes(status)) {
      throw new MonitoringValidationError(`Unknown status: ${filters.status}`);
    }
    where.status = status;
  }

  const createdAt = buildDateRange(filters);
  if (createdAt) where.createdAt = createdAt;

  const search = filters.search?.trim();
  if (search) {
    const contains = { contains: search, mode: 'insensitive' as const };
    where.OR = [
      { action: contains },
      { ipAddress: contains },
      { location: contains },
      {
        user: {
          is: {
            OR: [{ name: contains }, { email: contains }, { username: contains }],
          },
        },
      },
    ];
  }

  return where;
}

/** Scope guard for the monitored-users directory (User model). */
export function buildUserScopeWhere(
  actor: MonitoringActor,
  filters: LogFilters = {},
): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};

  if (actor.role === 'SUPER_ADMIN') {
    if (filters.universityId) where.institutionId = filters.universityId;
    if (filters.role) {
      const role = normalizeRoleParam(filters.role);
      if (!role) throw new MonitoringValidationError(`Unknown role: ${filters.role}`);
      where.role = role;
    }
  } else if (actor.role === 'ADMIN') {
    const institutionId = assertAdminScope(actor);
    if (filters.universityId && filters.universityId !== institutionId) {
      throw new MonitoringScopeError('University admins can only view their own university');
    }
    where.institutionId = institutionId;
    if (filters.role) {
      const role = normalizeRoleParam(filters.role);
      if (!role) throw new MonitoringValidationError(`Unknown role: ${filters.role}`);
      if (!SUBORDINATE_ROLES.includes(role)) {
        throw new MonitoringScopeError('University admins can only view subordinate roles');
      }
      where.role = role;
    } else {
      where.role = { in: SUBORDINATE_ROLES };
    }
  } else {
    throw new MonitoringScopeError('Forbidden');
  }

  const search = filters.search?.trim();
  if (search) {
    const contains = { contains: search, mode: 'insensitive' as const };
    where.OR = [{ name: contains }, { email: contains }, { username: contains }];
  }

  return where;
}

/**
 * Per-user drill-down guard: throws 403 unless the target user is inside the
 * actor's scope. SUPER_ADMIN: any user. University ADMIN: only subordinate
 * roles belonging to their own institution.
 */
export function assertCanViewMonitoredUser(
  actor: MonitoringActor,
  target: { id: string; role: Role; institutionId: string | null },
): void {
  if (actor.role === 'SUPER_ADMIN') return;
  if (actor.role === 'ADMIN') {
    const institutionId = assertAdminScope(actor);
    if (
      target.institutionId === institutionId &&
      SUBORDINATE_ROLES.includes(target.role)
    ) {
      return;
    }
    throw new MonitoringScopeError('Forbidden');
  }
  throw new MonitoringScopeError('Forbidden');
}

/** Resolve a user by Prisma id OR Clerk ID, enforcing the actor's scope. */
export async function resolveMonitoredUser(
  actor: MonitoringActor,
  userIdOrClerkId: string,
) {
  const user = await prisma.user.findFirst({
    where: { OR: [{ id: userIdOrClerkId }, { clerkId: userIdOrClerkId }] },
    include: {
      institution: { select: { id: true, name: true, shortName: true } },
    },
  });
  if (!user) throw new MonitoringNotFoundError();
  assertCanViewMonitoredUser(actor, user);
  return user;
}

export function parsePagination(params: {
  page?: string | number | null;
  limit?: string | number | null;
}): { page: number; limit: number; skip: number } {
  const page = Math.max(1, Number.parseInt(String(params.page ?? '1'), 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(String(params.limit ?? '50'), 10) || 50),
  );
  return { page, limit, skip: (page - 1) * limit };
}

const LOG_INCLUDE = {
  user: { select: { id: true, name: true, email: true, imageUrl: true, role: true } },
  university: { select: { id: true, name: true, shortName: true } },
} satisfies Prisma.UserActivityLogInclude;

export async function listActivityLogs(
  actor: MonitoringActor,
  filters: LogFilters & { page?: string | number | null; limit?: string | number | null },
) {
  const where = buildLogScopeWhere(actor, filters);
  const { page, limit, skip } = parsePagination(filters);
  const [logs, total] = await Promise.all([
    prisma.userActivityLog.findMany({
      where,
      include: LOG_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.userActivityLog.count({ where }),
  ]);
  return { logs, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getMonitoringSummary(actor: MonitoringActor, filters: LogFilters = {}) {
  const logWhere = buildLogScopeWhere(actor, {
    universityId: filters.universityId,
    role: filters.role,
  });
  const userWhere = buildUserScopeWhere(actor, {
    universityId: filters.universityId,
    role: filters.role,
  });

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [activeToday, logins24h, logins7d, failed24h, warnings24h, recentAlerts, monitoredAccounts, roleGroups] =
    await Promise.all([
      prisma.userActivityLog.groupBy({
        by: ['userId'],
        where: { ...logWhere, createdAt: { gte: startOfToday } },
      }),
      prisma.userActivityLog.count({
        where: { ...logWhere, category: 'AUTH_LOGIN', status: 'SUCCESS', createdAt: { gte: last24h } },
      }),
      prisma.userActivityLog.count({
        where: { ...logWhere, category: 'AUTH_LOGIN', status: 'SUCCESS', createdAt: { gte: last7d } },
      }),
      prisma.userActivityLog.count({
        where: { ...logWhere, category: 'AUTH_FAILED', createdAt: { gte: last24h } },
      }),
      prisma.userActivityLog.count({
        where: { ...logWhere, status: 'WARNING', createdAt: { gte: last24h } },
      }),
      prisma.userActivityLog.findMany({
        where: {
          ...logWhere,
          OR: [
            { status: 'WARNING' },
            { category: 'SECURITY_ALERT' },
            { category: 'AUTH_FAILED' },
          ],
        },
        include: LOG_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.user.count({ where: userWhere }),
      prisma.user.groupBy({ by: ['role'], where: userWhere, _count: { _all: true } }),
    ]);

  return {
    activeUsersToday: activeToday.length,
    totalLogins24h: logins24h,
    totalLogins7d: logins7d,
    failedLogins24h: failed24h,
    warnings24h,
    monitoredAccounts,
    roleBreakdown: roleGroups.map((group) => ({
      role: group.role,
      count: group._count._all,
    })),
    recentAlerts,
  };
}

export async function listMonitoredUsers(
  actor: MonitoringActor,
  filters: LogFilters & { page?: string | number | null; limit?: string | number | null },
) {
  const where = buildUserScopeWhere(actor, filters);
  const { page, limit, skip } = parsePagination(filters);

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        clerkId: true,
        name: true,
        email: true,
        username: true,
        imageUrl: true,
        role: true,
        institutionId: true,
        institution: { select: { id: true, name: true, shortName: true } },
        banned: true,
        locked: true,
        lastLoginAt: true,
        lastLoginIp: true,
        lastLoginUserAgent: true,
        loginCount: true,
      },
      orderBy: [{ lastLoginAt: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  const ids = users.map((user) => user.id);
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [failedGroups, lastLogins] = await Promise.all([
    ids.length
      ? prisma.userActivityLog.groupBy({
          by: ['userId'],
          where: { userId: { in: ids }, category: 'AUTH_FAILED', createdAt: { gte: since7d } },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    Promise.all(
      users.map((user) =>
        prisma.userActivityLog.findFirst({
          where: { userId: user.id, category: 'AUTH_LOGIN' },
          orderBy: { createdAt: 'desc' },
          select: { userAgent: true, ipAddress: true, location: true, createdAt: true },
        }),
      ),
    ),
  ]);

  const failedByUser = new Map(failedGroups.map((group) => [group.userId, group._count._all]));

  const rows = users.map((user, index) => {
    const lastLog = lastLogins[index];
    return {
      ...user,
      status: user.banned ? 'Suspended' : user.locked ? 'Locked' : 'Active',
      failedLogins7d: failedByUser.get(user.id) ?? 0,
      lastDevice: parseUserAgent(lastLog?.userAgent ?? user.lastLoginUserAgent),
      lastLogin: lastLog
        ? {
            ipAddress: lastLog.ipAddress,
            userAgent: lastLog.userAgent,
            location: lastLog.location,
            createdAt: lastLog.createdAt,
          }
        : null,
    };
  });

  return { users: rows, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getUserLogDetail(
  actor: MonitoringActor,
  userIdOrClerkId: string,
  filters: LogFilters & { page?: string | number | null; limit?: string | number | null },
) {
  const user = await resolveMonitoredUser(actor, userIdOrClerkId);

  const where: Prisma.UserActivityLogWhereInput = {
    ...buildLogScopeWhere(actor, filters),
    userId: user.id,
  };
  const { page, limit, skip } = parsePagination(filters);

  const [logs, total, loginHistory] = await Promise.all([
    prisma.userActivityLog.findMany({
      where,
      include: LOG_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.userActivityLog.count({ where }),
    prisma.userActivityLog.findMany({
      where: { userId: user.id, category: { in: AUTH_CATEGORIES } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        category: true,
        status: true,
        action: true,
        ipAddress: true,
        userAgent: true,
        location: true,
        createdAt: true,
      },
    }),
  ]);

  const deviceMap = new Map<string, { ipAddress: string | null; userAgent: string | null; device: string; lastSeenAt: Date }>();
  for (const entry of loginHistory) {
    const key = `${entry.ipAddress ?? ''}|${entry.userAgent ?? ''}`;
    if (!deviceMap.has(key)) {
      deviceMap.set(key, {
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        device: parseUserAgent(entry.userAgent),
        lastSeenAt: entry.createdAt,
      });
    }
  }

  return {
    user: {
      id: user.id,
      clerkId: user.clerkId,
      name: user.name,
      email: user.email,
      username: user.username,
      imageUrl: user.imageUrl,
      role: user.role,
      institutionId: user.institutionId,
      institution: user.institution,
      banned: user.banned,
      locked: user.locked,
      status: user.banned ? 'Suspended' : user.locked ? 'Locked' : 'Active',
      lastLoginAt: user.lastLoginAt,
      lastLoginIp: user.lastLoginIp,
      lastLoginUserAgent: user.lastLoginUserAgent,
      loginCount: user.loginCount,
      createdAt: user.createdAt,
    },
    logs,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    loginHistory,
    devices: [...deviceMap.values()],
  };
}

function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

type ExportableLog = {
  createdAt: Date;
  user: { name: string | null; email: string; role: Role } | null;
  university: { name: string } | null;
  userRole: string;
  category: LogCategory;
  action: string;
  status: LogStatus;
  ipAddress: string | null;
  location: string | null;
  userAgent: string | null;
  resourceType: string | null;
  resourceId: string | null;
};

export function buildActivityLogsCsv(logs: ExportableLog[]): string {
  const header = [
    'Timestamp',
    'User',
    'Email',
    'Role',
    'University',
    'Category',
    'Action',
    'Status',
    'IP Address',
    'Location',
    'Device',
    'User Agent',
    'Resource Type',
    'Resource ID',
  ].join(',');
  const lines = logs.map((log) =>
    [
      log.createdAt.toISOString(),
      log.user?.name ?? '',
      log.user?.email ?? '',
      log.userRole,
      log.university?.name ?? '',
      log.category,
      log.action,
      log.status,
      log.ipAddress ?? '',
      log.location ?? '',
      parseUserAgent(log.userAgent),
      log.userAgent ?? '',
      log.resourceType ?? '',
      log.resourceId ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...lines].join('\n');
}

export async function exportActivityLogsCsv(
  actor: MonitoringActor,
  filters: LogFilters & { userId?: string | null },
): Promise<string> {
  let where = buildLogScopeWhere(actor, filters);
  if (filters.userId) {
    const user = await resolveMonitoredUser(actor, filters.userId);
    where = { ...where, userId: user.id };
  }
  const logs = await prisma.userActivityLog.findMany({
    where,
    include: LOG_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 5000,
  });
  return buildActivityLogsCsv(logs);
}
