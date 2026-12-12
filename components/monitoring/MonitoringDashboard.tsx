'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Loader2,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
  LogIn,
} from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import { parseUserAgent } from '@/lib/monitoring/user-agent';
import {
  LOG_CATEGORY_LABELS,
  RoleBadge,
  StatusPill,
  formatDateTime,
  userDisplayName,
  userInitials,
  type MonitoredUserRow,
  type MonitoringLogRow,
  type MonitoringUserRef,
  type MonitoringMode,
  type MonitoringSummary,
} from '@/components/monitoring/shared';
import { cn } from '@/lib/utils';

type RangePreset = '24h' | '7d' | '30d' | 'custom';
type Tab = 'logs' | 'users';

interface PaginatedLogs {
  logs: MonitoringLogRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PaginatedUsers {
  users: MonitoredUserRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface Filters {
  search: string;
  role: string;
  universityId: string;
  category: string;
  status: string;
}

const EMPTY_FILTERS: Filters = {
  search: '',
  role: '',
  universityId: '',
  category: '',
  status: '',
};

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body as T;
}

function rangeParams(range: RangePreset, customFrom: string, customTo: string): URLSearchParams {
  const params = new URLSearchParams();
  if (range === 'custom') {
    if (customFrom) params.set('from', new Date(customFrom).toISOString());
    if (customTo) params.set('to', new Date(customTo).toISOString());
    return params;
  }
  const hours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30;
  params.set('from', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString());
  return params;
}

const selectClassName =
  'min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:ring-blue-950';

function Avatar({ user, size = 36 }: { user: MonitoringUserRef | null; size?: number }) {
  if (user?.imageUrl) {
    return (
      <Image
        src={user.imageUrl}
        alt=""
        width={size}
        height={size}
        className="h-9 w-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
      {userInitials(user)}
    </span>
  );
}

export default function MonitoringDashboard({
  mode,
  universityName,
  universities,
}: {
  mode: MonitoringMode;
  universityName?: string | null;
  universities?: { id: string; name: string }[];
}) {
  const isSuperAdmin = mode === 'super-admin';
  const [tab, setTab] = useState<Tab>('logs');
  const [range, setRange] = useState<RangePreset>('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [logsPage, setLogsPage] = useState(1);
  const [usersPage, setUsersPage] = useState(1);

  const [summary, setSummary] = useState<MonitoringSummary | null>(null);
  const [logsData, setLogsData] = useState<PaginatedLogs | null>(null);
  const [usersData, setUsersData] = useState<PaginatedUsers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const updateFilters = useCallback((patch: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setLogsPage(1);
    setUsersPage(1);
  }, []);

  const rangeKey = useMemo(
    () => rangeParams(range, customFrom, customTo).toString(),
    [range, customFrom, customTo],
  );

  const filterParams = useCallback(() => {
    const params = new URLSearchParams(rangeKey);
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (filters.role) params.set('role', filters.role);
    if (isSuperAdmin && filters.universityId) params.set('universityId', filters.universityId);
    if (filters.category) params.set('category', filters.category);
    if (filters.status) params.set('status', filters.status);
    return params;
  }, [rangeKey, debouncedSearch, filters, isSuperAdmin]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const summaryParams = new URLSearchParams();
        if (filters.role) summaryParams.set('role', filters.role);
        if (isSuperAdmin && filters.universityId) {
          summaryParams.set('universityId', filters.universityId);
        }
        const tasks: Promise<void>[] = [
          fetchJson<MonitoringSummary>(`/api/monitoring/summary?${summaryParams}`).then((data) => {
            if (!cancelled) setSummary(data);
          }),
        ];
        if (tab === 'logs') {
          const params = filterParams();
          params.set('page', String(logsPage));
          params.set('limit', '25');
          tasks.push(
            fetchJson<PaginatedLogs>(`/api/monitoring/logs?${params}`).then((data) => {
              if (!cancelled) setLogsData(data);
            }),
          );
        } else {
          const params = new URLSearchParams();
          if (debouncedSearch) params.set('search', debouncedSearch);
          if (filters.role) params.set('role', filters.role);
          if (isSuperAdmin && filters.universityId) {
            params.set('universityId', filters.universityId);
          }
          params.set('page', String(usersPage));
          params.set('limit', '25');
          tasks.push(
            fetchJson<PaginatedUsers>(`/api/monitoring/users?${params}`).then((data) => {
              if (!cancelled) setUsersData(data);
            }),
          );
        }
        await Promise.all(tasks);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load monitoring data');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, refreshKey, rangeKey, debouncedSearch, filters.role, filters.universityId, filters.category, filters.status, logsPage, usersPage, isSuperAdmin, filterParams]);

  const exportHref = useMemo(() => {
    const params = filterParams();
    return `/api/monitoring/export?${params.toString()}`;
  }, [filterParams]);

  const title = isSuperAdmin
    ? 'Platform Login & Activity Monitoring'
    : `${universityName ?? 'University'} — User Monitoring`;
  const alertTotal = (summary?.failedLogins24h ?? 0) + (summary?.warnings24h ?? 0);

  const kpis = [
    {
      label: 'Total Logins (24h)',
      value: summary?.totalLogins24h ?? 0,
      hint: `${summary?.totalLogins7d ?? 0} in the last 7 days`,
      icon: LogIn,
      highlight: false,
    },
    {
      label: 'Active Users Today',
      value: summary?.activeUsersToday ?? 0,
      hint: 'Users with recorded activity today',
      icon: UserCheck,
      highlight: false,
    },
    {
      label: 'Failed Logins / Alerts',
      value: summary?.failedLogins24h ?? 0,
      hint: `${summary?.warnings24h ?? 0} warning(s) in the last 24h`,
      icon: ShieldAlert,
      highlight: alertTotal > 0,
    },
    {
      label: 'Monitored Accounts',
      value: summary?.monitoredAccounts ?? 0,
      hint: isSuperAdmin ? 'All roles, all universities' : 'Lecturers, Tutors & Students',
      icon: Users,
      highlight: false,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isSuperAdmin
              ? 'Login history and recorded user activity across every university on the platform.'
              : 'Login history and recorded activity for users in your university.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date range"
            className={selectClassName}
            value={range}
            onChange={(e) => setRange(e.target.value as RangePreset)}
          >
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom</option>
          </select>
          {range === 'custom' && (
            <>
              <input
                type="datetime-local"
                aria-label="From date"
                className={selectClassName}
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
              <input
                type="datetime-local"
                aria-label="To date"
                className={selectClassName}
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </>
          )}
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </button>
          <a
            href={exportHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-500 px-3.5 text-sm font-semibold text-white transition hover:bg-blue-600"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={cn(
              'rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-900',
              kpi.highlight ? 'border-red-200 dark:border-red-900/60' : 'border-slate-200 dark:border-slate-800',
            )}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
              <kpi.icon
                className={cn(
                  'h-5 w-5',
                  kpi.highlight ? 'text-red-500' : 'text-blue-500',
                )}
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
              {loading && !summary ? '…' : kpi.value.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{kpi.hint}</p>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Tabs card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex gap-1 border-b border-slate-200 px-3 pt-3 dark:border-slate-800" role="tablist" aria-label="Monitoring views">
          {(
            [
              { id: 'logs', label: 'All Logs' },
              { id: 'users', label: 'Users Directory' },
            ] as { id: Tab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                '-mb-px rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-medium transition',
                tab === item.id
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 p-3.5 dark:border-slate-800">
          <div className="min-w-52 flex-1">
            <SearchInput
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              onClear={() => updateFilters({ search: '' })}
              placeholder={
                tab === 'logs'
                  ? 'Search by user, email, IP, or action…'
                  : 'Search users by name or email…'
              }
              aria-label={tab === 'logs' ? 'Search logs' : 'Search users'}
              rightSlot={
                loading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" aria-hidden="true" />
                ) : undefined
              }
            />
          </div>
          <select
            aria-label="Filter by role"
            className={selectClassName}
            value={filters.role}
            onChange={(e) => updateFilters({ role: e.target.value })}
          >
            <option value="">All roles</option>
            {isSuperAdmin && (
              <>
                <option value="SUPER_ADMIN">Super Admin</option>
                <option value="ADMIN">University Admin</option>
              </>
            )}
            <option value="LECTURER">Lecturer</option>
            <option value="TUTOR">Tutor</option>
            <option value="STUDENT">Student</option>
          </select>
          {isSuperAdmin && (
            <select
              aria-label="Filter by university"
              className={selectClassName}
              value={filters.universityId}
              onChange={(e) => updateFilters({ universityId: e.target.value })}
            >
              <option value="">All universities</option>
              {(universities ?? []).map((university) => (
                <option key={university.id} value={university.id}>
                  {university.name}
                </option>
              ))}
            </select>
          )}
          {tab === 'logs' && (
            <>
              <select
                aria-label="Filter by event category"
                className={selectClassName}
                value={filters.category}
                onChange={(e) => updateFilters({ category: e.target.value })}
              >
                <option value="">All event types</option>
                {Object.entries(LOG_CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                className={selectClassName}
                value={filters.status}
                onChange={(e) => updateFilters({ status: e.target.value })}
              >
                <option value="">All statuses</option>
                <option value="SUCCESS">Success</option>
                <option value="FAILED">Failed</option>
                <option value="WARNING">Warning</option>
              </select>
            </>
          )}
        </div>

        {tab === 'logs' ? (
          <LogsTable
            data={logsData}
            loading={loading}
            isSuperAdmin={isSuperAdmin}
            page={logsPage}
            onPageChange={setLogsPage}
          />
        ) : (
          <UsersTable
            data={usersData}
            loading={loading}
            isSuperAdmin={isSuperAdmin}
            page={usersPage}
            onPageChange={setUsersPage}
          />
        )}
      </div>

      {summary && summary.recentAlerts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Most recent alerts
          </h2>
          <ul className="mt-2 space-y-1.5">
            {summary.recentAlerts.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-amber-900 dark:text-amber-200">
                <StatusPill status={alert.status} />
                <span className="font-medium">{userDisplayName(alert.user)}</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {alert.action} · {formatDateTime(alert.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <span>
        {total.toLocaleString()} record{total === 1 ? '' : 's'} · Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 transition enabled:hover:border-slate-300 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 transition enabled:hover:border-slate-300 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function LogsTable({
  data,
  loading,
  isSuperAdmin,
  page,
  onPageChange,
}: {
  data: PaginatedLogs | null;
  loading: boolean;
  isSuperAdmin: boolean;
  page: number;
  onPageChange: (page: number) => void;
}) {
  if (!loading && (!data || data.logs.length === 0)) {
    return (
      <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No activity logs match these filters.
      </p>
    );
  }
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              {isSuperAdmin && <th className="px-4 py-3 font-medium">University</th>}
              <th className="px-4 py-3 font-medium">Event / Action</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Device &amp; IP</th>
              <th className="px-4 py-3 font-medium">Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {(data?.logs ?? []).map((log) => (
              <tr
                key={log.id}
                className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/monitoring/users/${log.userId}`}
                    className="flex items-center gap-2.5"
                    aria-label={`View logs for ${userDisplayName(log.user)}`}
                  >
                    <Avatar user={log.user} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-800 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400">
                        {userDisplayName(log.user)}
                      </span>
                      <span className="block truncate text-xs text-slate-400">{log.user?.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <RoleBadge role={log.userRole} />
                </td>
                {isSuperAdmin && (
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {log.university?.name ?? 'Platform'}
                  </td>
                )}
                <td className="px-4 py-3">
                  <span className="block font-medium text-slate-800 dark:text-slate-100">{log.action}</span>
                  <span className="block text-xs text-slate-400">
                    {LOG_CATEGORY_LABELS[log.category] ?? log.category}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={log.status} />
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  <span className="block">{parseUserAgent(log.userAgent)}</span>
                  <span className="block text-xs text-slate-400">
                    {log.ipAddress ?? '—'}
                    {log.location ? ` · ${log.location}` : ''}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                  {formatDateTime(log.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <Pagination page={page} totalPages={data.totalPages} total={data.total} onPageChange={onPageChange} />
      )}
    </div>
  );
}

function UsersTable({
  data,
  loading,
  isSuperAdmin,
  page,
  onPageChange,
}: {
  data: PaginatedUsers | null;
  loading: boolean;
  isSuperAdmin: boolean;
  page: number;
  onPageChange: (page: number) => void;
}) {
  if (!loading && (!data || data.users.length === 0)) {
    return (
      <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        No users match these filters.
      </p>
    );
  }
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              {isSuperAdmin && <th className="px-4 py-3 font-medium">University</th>}
              <th className="px-4 py-3 font-medium">Last Login</th>
              <th className="px-4 py-3 font-medium">Total Logins</th>
              <th className="px-4 py-3 font-medium">Failed Attempts (7d)</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {(data?.users ?? []).map((user) => (
              <tr
                key={user.id}
                className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar user={user} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-800 dark:text-slate-100">
                        {userDisplayName(user)}
                      </span>
                      <span className="block truncate text-xs text-slate-400">{user.email}</span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <RoleBadge role={user.role} />
                </td>
                {isSuperAdmin && (
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {user.institution?.name ?? 'Platform'}
                  </td>
                )}
                <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                  {formatDateTime(user.lastLoginAt)}
                </td>
                <td className="px-4 py-3 tabular-nums text-slate-800 dark:text-slate-100">{user.loginCount}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'tabular-nums',
                      user.failedLogins7d > 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-300',
                    )}
                  >
                    {user.failedLogins7d}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex rounded-full border px-2 py-0.5 text-xs font-medium',
                      user.status === 'Active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300',
                    )}
                  >
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/monitoring/users/${user.id}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-medium whitespace-nowrap text-blue-600 transition hover:border-blue-300 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    View User Logs
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <Pagination page={page} totalPages={data.totalPages} total={data.total} onPageChange={onPageChange} />
      )}
    </div>
  );
}
