'use client';

// Minimal widget-only control row. The full-page /assistant view renders NO
// header banner at all; the floating docked popup keeps only compact
// expand/close icon controls — zero title banner, subtitle, view-mode toggle,
// mail, or refresh clutter.
import { GraduationCap, Maximize2, X } from 'lucide-react';

interface AssistantHeaderProps {
  onClose?: () => void;
  onExpand?: () => void;
}

export function AssistantHeader({ onClose, onExpand }: AssistantHeaderProps) {
  const iconButtonClass =
    'flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-muted-foreground transition hover:bg-slate-100 hover:text-slate-900';

  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-light">
          <GraduationCap className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <span className="truncate text-xs font-semibold text-foreground">AI Assistant</span>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onExpand ? (
          <button
            type="button"
            onClick={onExpand}
            className={iconButtonClass}
            aria-label="Open full-page assistant"
            title="Open full-page assistant"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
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
