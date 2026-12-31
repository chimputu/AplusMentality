'use client';
import { Button } from '@/components/ui/button';

import { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Database,
  Key,
  Table,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Server,
  Globe,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/page-shell';
import {Alert, AlertDescription } from '@/components/ui/alert';

interface HealthData {
  status: 'ok' | 'warning' | 'critical';
  uptime: number;
  timestamp: string;
  checks: {
    database: string;
    databaseDetails: string | null;
    redis: string;
    redisDetails?: string | null;
    tables: Record<string, 'ok' | 'missing'>;
    environment: Record<string, 'ok' | 'missing'>;
    clerkKeyMode: 'test' | 'production' | 'unknown';
  };
  warnings: string[];
  responseTime: string;
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'ok') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-success-bg dark:bg-success-bg text-success dark:text-success rounded-full">
        <CheckCircle2 className="w-3 h-3" /> OK
      </span>
    );
  }
  if (status === 'warning' || status === 'test') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-warning-bg dark:bg-warning-bg text-yellow-700 dark:text-warning rounded-full">
        <AlertTriangle className="w-3 h-3" /> Warning
      </span>
    );
  }
  if (status === 'critical' || status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-destructive rounded-full">
        <XCircle className="w-3 h-3" /> Critical
      </span>
    );
  }
  if (status === 'missing') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-destructive rounded-full">
        <XCircle className="w-3 h-3" /> Missing
      </span>
    );
  }
  if (status === 'production') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-success-bg dark:bg-success-bg text-success dark:text-success rounded-full">
        <CheckCircle2 className="w-3 h-3" /> Production
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-muted text-foreground dark:text-muted-foreground rounded-full">
      Unknown
    </span>
  );
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function SystemHealthPage() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health/detailed');
      if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
      const json = await res.json();
      setData(json);
      setError(null);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to fetch health data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void fetchHealth(); });
    const interval = setInterval(fetchHealth, 30_000);
    return () => clearInterval(interval);
  }, [fetchHealth]);

  const overallStatusColor = {
    ok: 'border-green-500 bg-green-50 dark:bg-green-900/10',
    warning: 'border-yellow-500 bg-yellow-50 dark:bg-yellow-900/10',
    critical: 'border-red-500 bg-red-50 dark:bg-red-900/10',
  };

  const tables = data?.checks.tables || {};
  const envVars = data?.checks.environment || {};

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" />
            System Health
          </span>
        }
        description="Monitor environment configuration, database tables, and service status"
        className="mb-6"
        actions={
          <Button variant="outline" onClick={fetchHealth} disabled={loading} aria-label="Refresh health status">
            <RefreshCw className={loading ? 'animate-spin' : undefined} />
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>Failed to load health data: {error}</AlertDescription>
        </Alert>
      )}

      {data && (
        <>
          {/* Overall Status */}
          <div className={`mb-6 p-4 rounded-lg border-2 ${overallStatusColor[data.status] || ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground dark:text-muted-foreground">Overall Status</p>
                <div className="flex items-center gap-2 mt-1">
                  <StatusBadge status={data.status} />
                  <span className="text-sm text-muted-foreground">
                    Uptime: {formatUptime(data.uptime)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground dark:text-muted-foreground">Response Time</p>
                <p className="text-lg font-mono font-bold text-foreground">
                  {data.responseTime}
                </p>
              </div>
            </div>
          </div>

          {/* Warnings */}
          {data.warnings.length > 0 && (
            <div className="mb-6 p-4 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg">
              <h2 className="text-sm font-semibold text-primary dark:text-primary mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Warnings ({data.warnings.length})
              </h2>
              <ul className="space-y-1">
                {data.warnings.map((w, i) => (
                  <li key={i} className="text-sm text-primary dark:text-primary">
                    • {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Database */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Database className="w-5 h-5 text-primary" />
                Database
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">Connectivity</span>
                  <StatusBadge status={data.checks.database} />
                </div>
                {data.checks.databaseDetails && (
                  <p className="text-xs text-destructive bg-destructive/10 p-2 rounded">
                    {data.checks.databaseDetails}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">Redis Cache</span>
                  <StatusBadge status={data.checks.redis} />
                </div>
                {data.checks.redisDetails && (
                  <p className="text-xs text-destructive bg-destructive/10 dark:bg-destructive/10 p-2 rounded">
                    {data.checks.redisDetails}
                  </p>
                )}
              </div>
            </div>

            {/* Environment Variables */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Key className="w-5 h-5 text-purple-600" />
                Environment Variables
              </h2>
              <div className="space-y-2">
                {Object.entries(envVars).map(([name, status]) => (
                  <div key={name} className="flex items-center justify-between">
                    <span className="text-sm font-mono text-foreground">{name}</span>
                    <StatusBadge status={status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Database Tables */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm md:col-span-2">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Table className="w-5 h-5 text-success" />
                Required Database Tables
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.entries(tables).map(([name, status]) => (
                  <div key={name} className="flex items-center justify-between p-2 bg-muted dark:bg-input/50 rounded">
                    <span className="text-sm text-foreground">{name}</span>
                    <StatusBadge status={status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Clerk Configuration */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-indigo-600" />
                Clerk Configuration
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">API Key Mode</span>
                  <StatusBadge status={data.checks.clerkKeyMode} />
                </div>
                {data.checks.clerkKeyMode === 'test' && (
                  <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-warning/30 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-warning">
                    <p className="font-medium mb-1">Test keys detected</p>
                    <p>Some Clerk features may be limited. Switch to <code className="bg-warning-bg dark:bg-yellow-900/40 px-1 rounded">pk_live_</code> keys for production.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Server Info */}
            <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Server className="w-5 h-5 text-muted-foreground" />
                Server Info
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">Uptime</span>
                  <span className="text-sm font-mono text-foreground">
                    {formatUptime(data.uptime)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">Last Check</span>
                  <span className="text-sm font-mono text-foreground">
                    {new Date(data.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground dark:text-muted-foreground">Response Time</span>
                  <span className="text-sm font-mono text-foreground">
                    {data.responseTime}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      )}
    </div>
  );
}
