'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  Clock3,
  Download,
  Loader2,
  MapPin,
  MonitorSmartphone,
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
  type MonitoringLogRow,
} from '@/components/monitoring/shared';
import { cn } from '@/lib/utils';

interface UserDetailUser {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  imageUrl: string | null;
  role: string;
  institutionId: string | null;
  institution: { id: string; name: string; shortName: string | null } | null;
  status: string;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  lastLoginUserAgent: string | null;
  loginCount: number;
  createdAt: string;
}

interface UserDetailResponse {
  user: UserDetailUser;
  logs: MonitoringLogRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  devices: {
    ipAddress: string | null;
    userAgent: string | null;
    device: string;
    lastSeenAt: string;
  }[];
}

type ScopeFilter = 'all' | 'login';
type ViewMode = 'timeline' | 'table';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body as T;
}

const selectClassName =
  'min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:ring-blue-950';

export default function UserLogView({ userId }: { userId: string }) {
  const [detail, setDetail] = useState<UserDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [scope, setScope] = useState<ScopeFilter>('all');
  const [status, setStatus] = useState('');
  const [range, setRange] = useState<'24h' | '7d' | '30d' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [view, setView] = useState<ViewMode>('timeline');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (scope === 'login') params.set('loginOnly', 'true');
        if (status) params.set('status', status);
        if (debouncedSearch) params.set('search', debouncedSearch);
        if (range !== 'all') {
          const hours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30;
          params.set('from', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString());
        }
        params.set('page', String(page));
        params.set('limit', '50');
        const data = await fetchJson<UserDetailResponse>(
          `/api/monitoring/users/${encodeURIComponent(userId)}/logs?${params.toString()}`,
        );
        if (!cancelled) {
          setDetail(data);
          setForbidden(false);
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load user logs';
          setError(message);
          if (/forbidden/i.test(message)) setForbidden(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, scope, status, debouncedSearch, range, page]);

  const exportHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set('userId', userId);
    if (scope === 'login') params.set('loginOnly', 'true');
    if (status) params.set('status', status);
    if (debouncedSearch) params.set('search', debouncedSearch);
    return `/api/monitoring/export?${params.toString()}`;
  }, [userId, scope, status, debouncedSearch]);

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  if (forbidden) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <BackLink />
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <h1 className="text-lg font-semibold text-red-700 dark:text-red-300">403 — Access denied</h1>
          <p className="mt-1 text-sm text-red-600 dark:text-red-400">
            You do not have permission to view this user&apos;s activity logs. They are outside your
            university scope or belong to a role you cannot monitor.
          </p>
        </div>
      </div>
    );
  }

  const user = detail?.user;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink />
        <a
          href={exportHref}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-500 px-3.5 text-sm font-semibold text-white transition hover:bg-blue-600"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export User Logs
        </a>
      </div>

      {error && !forbidden && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Identity card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading && !user ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading user…
          </div>
        ) : user ? (
          <div className="flex flex-wrap items-start gap-4">
            {user.imageUrl ? (
              <Image src={user.imageUrl} alt="" width={64} height={64} className="h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-xl font-bold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                {userInitials(user)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                  {userDisplayName(user)}
                </h1>
                <RoleBadge role={user.role} />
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
              </div>
              <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {user.institution?.name ?? 'Platform-level account'}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Last login</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                    {formatDateTime(user.lastLoginAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Total logins</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 tabular-nums dark:text-slate-100">
                    {user.loginCount.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Last known IP</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                    {user.lastLoginIp ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Last device</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                    {parseUserAgent(user.lastLoginUserAgent)}
                  </dd>
                </div>
              </dl>
              {detail && detail.devices.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Known devices &amp; networks
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {detail.devices.slice(0, 8).map((device, index) => (
                      <span
                        key={`${device.ipAddress ?? ''}-${device.userAgent ?? ''}-${index}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <MonitorSmartphone className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                        {device.device}
                        {device.ipAddress ? ` · ${device.ipAddress}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-52 flex-1">
          <SearchInput
            value={search}
            onChange={(e) => resetPage(setSearch)(e.target.value)}
            onClear={() => resetPage(setSearch)('')}
            placeholder="Search this user's events…"
            aria-label="Search user logs"
            rightSlot={
              loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" aria-hidden="true" /> : undefined
            }
          />
        </div>
        <div className="flex rounded-xl border border-slate-200 p-1 dark:border-slate-700" role="group" aria-label="Activity scope">
          {(
            [
              { value: 'all', label: 'All Activity' },
              { value: 'login', label: 'Login History Only' },
            ] as { value: ScopeFilter; label: string }[]
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={scope === option.value}
              onClick={() => resetPage(setScope)(option.value)}
              className={cn(
                'min-h-9 rounded-lg px-3 text-sm font-medium transition',
                scope === option.value
                  ? 'bg-blue-500 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by status"
          className={selectClassName}
          value={status}
          onChange={(e) => resetPage(setStatus)(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILED">Failed</option>
          <option value="WARNING">Warning</option>
        </select>
        <select
          aria-label="Filter by date range"
          className={selectClassName}
          value={range}
          onChange={(e) => resetPage(setRange)(e.target.value as typeof range)}
        >
          <option value="all">All time</option>
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
        <div className="flex rounded-xl border border-slate-200 p-1 dark:border-slate-700" role="group" aria-label="View mode">
          {(
            [
              { value: 'timeline', label: 'Timeline' },
              { value: 'table', label: 'Table' },
            ] as { value: ViewMode; label: string }[]
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={view === option.value}
              onClick={() => setView(option.value)}
              className={cn(
                'min-h-9 rounded-lg px-3 text-sm font-medium transition',
                view === option.value
                  ? 'bg-blue-500 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Logs */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {!loading && detail && detail.logs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No events match these filters for this user.
          </p>
        ) : view === 'timeline' ? (
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {(detail?.logs ?? []).map((log) => (
              <li key={log.id} className="flex gap-3.5 p-4">
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                    log.status === 'FAILED'
                      ? 'bg-red-500'
                      : log.status === 'WARNING'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-100">{log.action}</span>
                    <StatusPill status={log.status} />
                    <span className="text-xs text-slate-400">
                      {LOG_CATEGORY_LABELS[log.category] ?? log.category}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(log.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
                      {parseUserAgent(log.userAgent)}
                      {log.ipAddress ? ` · ${log.ipAddress}` : ''}
                    </span>
                    {log.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {log.location}
                      </span>
                    )}
                  </p>
                  {log.metadata ? <MetadataDetails metadata={log.metadata} /> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Device &amp; IP</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {(detail?.logs ?? []).map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatDateTime(log.createdAt)}
                    </td>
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
                      <span className="block text-xs text-slate-400">{log.ipAddress ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{log.location ?? '—'}</td>
                    <td className="px-4 py-3">
                      {log.metadata ? <MetadataDetails metadata={log.metadata} /> : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {detail && detail.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              {detail.total.toLocaleString()} events · Page {detail.page} of {detail.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 transition enabled:hover:border-slate-300 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= detail.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 transition enabled:hover:border-slate-300 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/monitoring"
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to Monitoring
    </Link>
  );
}

function MetadataDetails({ metadata }: { metadata: unknown }) {
  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400">
        Details
      </summary>
      <pre className="mt-1.5 max-w-xl overflow-x-auto rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {JSON.stringify(metadata, null, 2)}
      </pre>
    </details>
  );
}
