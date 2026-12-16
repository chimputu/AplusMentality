const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-foreground dark:bg-slate-800 dark:text-slate-200',
  PENDING_REVIEW: 'bg-warning-bg text-warning dark:bg-amber-900/40 dark:text-amber-200',
  PUBLISHED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  UNPUBLISHED: 'bg-slate-100 text-foreground dark:bg-slate-800 dark:text-slate-200',
  ARCHIVED: 'bg-slate-100 text-foreground dark:bg-slate-800 dark:text-slate-200',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'Pending review',
  PUBLISHED: 'Published',
  REJECTED: 'Rejected',
  UNPUBLISHED: 'Unpublished',
  ARCHIVED: 'Withdrawn',
};

export function MaterialStatusBadge({ status }: { status: string }) {
  const styles = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;
  const label = STATUS_LABELS[status] ?? 'Unknown status';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>
      {label}
    </span>
  );
}