'use client';

// Admin-only check that the official HELSB/HEA source pages are reachable.
// Results are reported for the editor's awareness; nothing is auto-published.
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface SourceCheck {
  label: string;
  url: string;
  ok: boolean;
  status: number | null;
}

export function RefreshSourcesButton() {
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState<SourceCheck[] | null>(null);

  const handleRefresh = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/blog/refresh', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        sources?: SourceCheck[];
        error?: string;
      };
      if (!res.ok || !data.sources) {
        throw new Error(data.error || 'Source check failed');
      }
      setResults(data.sources);
      const unreachable = data.sources.filter((s) => !s.ok).length;
      if (unreachable === 0) {
        toast.success('All official sources reachable');
      } else {
        toast.error(`${unreachable} source(s) unreachable — check the list below`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Source check failed');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleRefresh}
        disabled={checking}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
        {checking ? 'Checking sources…' : 'Refresh official sources'}
      </button>
      {results && (
        <ul className="mt-3 space-y-1.5 text-sm" aria-live="polite">
          {results.map((s) => (
            <li key={s.url} className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  s.ok
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                }`}
              >
                {s.ok ? `Reachable${s.status ? ` (${s.status})` : ''}` : 'Unreachable'}
              </span>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground underline-offset-2 hover:underline dark:text-slate-300"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
