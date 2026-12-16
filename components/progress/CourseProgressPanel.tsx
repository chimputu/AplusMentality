'use client';

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Circle,
  Video,
  Presentation,
  HelpCircle,
  FileText,
  BookOpen,
  ArrowRight,
  Loader2,
  PartyPopper,
  type LucideIcon,
} from 'lucide-react';
import { updateResourceProgressAction } from '@/lib/actions/progress';
import {
  categoryOf,
  type CourseProgressSummary,
  type ProgressCategory,
  type ResourceType,
} from '@/lib/progress-shared';

export interface ProgressResourceItem {
  id: string;
  /** Raw ResourceProgress type (VIDEO/SLIDE/QUIZ/TEST/ASSIGNMENT/PAST_PAPER/ASSESSMENT). */
  type: ResourceType;
  title: string;
  href: string;
}

const CATEGORY_META: Record<ProgressCategory, { label: string; Icon: LucideIcon }> = {
  VIDEO: { label: 'Videos', Icon: Video },
  SLIDE: { label: 'Slides', Icon: Presentation },
  QUIZ: { label: 'Quizzes & Tests', Icon: HelpCircle },
  ASSIGNMENT: { label: 'Assignments', Icon: FileText },
  PAST_PAPER: { label: 'Past Papers', Icon: BookOpen },
};

const resKey = (item: ProgressResourceItem) => `${categoryOf(item.type)}:${item.id}`;

function toggleKey(keys: string[], k: string): string[] {
  return keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k];
}

/**
 * Course workspace progress summary + per-resource completion toggles.
 * Toggles are optimistic (useOptimistic): the bar and checkmarks flip
 * instantly, then reconcile with the server action; failures roll back
 * with a toast. Window-focus re-sync keeps other tabs honest.
 */
export default function CourseProgressPanel({
  courseId,
  resources,
  initialCompletedKeys,
  initialSummary,
}: {
  courseId: string;
  resources: ProgressResourceItem[];
  initialCompletedKeys: string[];
  initialSummary: CourseProgressSummary;
}) {
  const router = useRouter();
  const [optimisticKeys, addOptimistic] = useOptimistic<string[], string>(initialCompletedKeys, toggleKey);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastRefreshRef = useRef(0);

  // Multi-tab freshness: revalidate server data when the window regains focus.
  useEffect(() => {
    const onFocus = () => {
      const now = Date.now();
      if (now - lastRefreshRef.current < 3000) return;
      lastRefreshRef.current = now;
      router.refresh();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [router]);

  if (resources.length === 0) return null;

  const completedSet = new Set(optimisticKeys);
  const completedItems = resources.filter((r) => completedSet.has(resKey(r))).length;
  const totalItems = resources.length;
  const percentage = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);
  const isComplete = percentage === 100;
  const nextItem = resources.find((r) => !completedSet.has(resKey(r)));

  function handleToggle(item: ProgressResourceItem) {
    const k = resKey(item);
    const completing = !completedSet.has(k);
    setPendingKey(k);
    startTransition(async () => {
      addOptimistic(k);
      const res = await updateResourceProgressAction({
        courseId,
        resourceId: item.id,
        resourceType: item.type,
        isCompleted: completing,
        progressPct: completing ? 100 : 0,
      });
      setPendingKey(null);
      if (!res.ok) {
        toast.error(res.error);
        return; // optimistic value rolls back when the transition settles
      }
      router.refresh();
    });
  }

  return (
    <section
      aria-label="Your course progress"
      className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-border dark:bg-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-gray-100">
            Your Progress
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground dark:text-muted-foreground">
            {completedItems} of {totalItems} items completed
          </p>
        </div>
        {isComplete ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            <PartyPopper className="h-4 w-4" aria-hidden="true" /> Course Completed
          </span>
        ) : nextItem ? (
          <Link
            href={nextItem.href}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            Continue Next Lesson <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-gray-700"
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${percentage}% complete`}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${isComplete ? 'bg-emerald-500' : 'bg-primary'}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className="text-sm font-bold text-slate-900 tabular-nums dark:text-gray-100">{percentage}%</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(Object.keys(initialSummary.byCategory) as ProgressCategory[]).map((cat) => {
          const { label, Icon } = CATEGORY_META[cat];
          const done = resources.filter((r) => categoryOf(r.type) === cat && completedSet.has(resKey(r))).length;
          const total = resources.filter((r) => categoryOf(r.type) === cat).length;
          return (
            <div key={cat} className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-gray-700/50">
              <Icon className="mx-auto h-4 w-4 text-muted-foreground dark:text-gray-300" aria-hidden="true" />
              <p className="mt-1 text-sm font-semibold text-slate-800 tabular-nums dark:text-gray-100">
                {done}/{total}
              </p>
              <p className="text-caption font-medium text-muted-foreground dark:text-muted-foreground">{label}</p>
            </div>
          );
        })}
      </div>

      <ul className="mt-4 divide-y divide-slate-100 dark:divide-gray-700/60">
        {resources.map((item) => {
          const k = resKey(item);
          const done = completedSet.has(k);
          const pending = pendingKey === k;
          return (
            <li key={`${item.type}-${item.id}`} className="flex items-center gap-3 py-2.5">
              <button
                type="button"
                onClick={() => handleToggle(item)}
                disabled={pending}
                aria-pressed={done}
                aria-label={done ? `Mark "${item.title}" not completed` : `Mark "${item.title}" complete`}
                className="shrink-0 rounded-full transition hover:scale-110 disabled:cursor-wait"
              >
                {pending ? (
                  <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
                ) : done ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Circle className="h-6 w-6 text-slate-300 transition hover:text-primary" aria-hidden="true" />
                )}
              </button>
              <Link href={item.href} className="group min-w-0 flex-1">
                <span
                  className={`block truncate text-sm font-medium ${
                    done
                      ? 'text-muted-foreground line-through dark:text-muted-foreground'
                      : 'text-slate-800 group-hover:text-primary dark:text-gray-100 dark:group-hover:text-blue-300'
                  }`}
                >
                  {item.title}
                </span>
                <span className="text-xs text-muted-foreground">{CATEGORY_META[categoryOf(item.type)].label}</span>
              </Link>
              {done ? (
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-caption font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                  Done
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
