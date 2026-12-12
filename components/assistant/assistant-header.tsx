'use client';

// Slim widget-only header. The full-page /assistant view renders NO header
// banner (the dashboard shell already provides context there); the docked
// widget keeps a compact title row with expand/close controls only — no
// mail, refresh, subtitle, or view-mode toggle.
import { GraduationCap, Maximize2, X } from 'lucide-react';

interface AssistantHeaderProps {
  onClose?: () => void;
  onExpand?: () => void;
}

export function AssistantHeader({ onClose, onExpand }: AssistantHeaderProps) {
  const iconButtonClass =
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/80 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900';

  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50">
          <GraduationCap className="h-4.5 w-4.5 text-blue-500" aria-hidden="true" />
        </div>
        <p className="truncate text-sm font-bold text-slate-900">A+ Mentality Assistant</p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onExpand ? (
          <button
            type="button"
            onClick={onExpand}
            className={iconButtonClass}
            aria-label="Open full-page assistant"
            title="Open full-page view"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className={iconButtonClass}
            aria-label="Close assistant"
            title="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
