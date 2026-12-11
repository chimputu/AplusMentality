'use client';

import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { ClientPortal } from '@/components/ui/portal';
import { cn } from '@/lib/utils';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom';
  className?: string;
}

/**
 * Accessible portal-rendered Tooltip so tooltips are never clipped by
 * ancestor `overflow-hidden` or `backdrop-filter` containers.
 */
export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const show = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: side === 'top' ? rect.top - 8 : rect.bottom + 8,
      left: rect.left + rect.width / 2,
    });
    setOpen(true);
  }, [side]);

  const hide = useCallback(() => {
    setOpen(false);
  }, []);

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {open && coords && (
        <ClientPortal>
          <span
            id={id}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: side === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
            }}
            className={cn(
              'pointer-events-none z-[10000] max-w-xs rounded-lg border border-border bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-950',
              className,
            )}
          >
            {content}
          </span>
        </ClientPortal>
      )}
    </>
  );
}
