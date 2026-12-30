'use client';

import Link from 'next/link';
import { BookOpen, CheckCircle2, PlayCircle, RotateCcw } from 'lucide-react';
import type { TopicMasterySummary } from '@/lib/study/topic-mastery';

interface TopicMasteryCardProps {
  summaries: TopicMasterySummary[];
  title?: string;
}

export function TopicMasteryCard({
  summaries,
  title = 'Topics to revise',
}: TopicMasteryCardProps) {
  if (summaries.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
        </div>
        <span className="text-xs text-muted-foreground">
          {summaries.filter((s) => s.missedCount > 0).length} need review
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {summaries.map((item) => {
          const badgeClasses =
            item.status === 'mastered'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
              : item.status === 'improving'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                : 'bg-destructive/15 text-destructive';
          const barClasses =
            item.status === 'mastered'
              ? 'bg-emerald-500'
              : item.status === 'improving'
                ? 'bg-amber-500'
                : 'bg-destructive';

          return (
            <div
              key={item.topic}
              className="rounded-xl border border-border bg-background/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground truncate">
                      {item.topic}
                    </h3>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClasses}`}>
                      {item.masteryPercent}% mastery
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.guidanceMessage}
                  </p>
                </div>
                {item.status === 'mastered' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
                )}
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${barClasses}`}
                  style={{ width: `${item.masteryPercent}%` }}
                />
              </div>

              {item.recommendedVideos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.recommendedVideos.map((video) => (
                    <Link
                      key={video.id}
                      href={video.href}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-primary hover:bg-muted transition"
                    >
                      <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate max-w-[240px]">{video.title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
