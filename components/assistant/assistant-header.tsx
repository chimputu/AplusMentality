'use client';

// Shared assistant header used by both the floating widget and the
// full-page view. Cool-grey/slate design per the dual-mode redesign spec.
import { GraduationCap, Mail, Maximize2, RefreshCw, X } from 'lucide-react';
import { useAssistant } from './assistant-context';
import { cn } from '@/lib/utils';

interface AssistantHeaderProps {
  variant: 'widget' | 'page';
  onClose?: () => void;
  onExpand?: () => void;
  onDockedWidget?: () => void;
}

export function AssistantHeader({ variant, onClose, onExpand, onDockedWidget }: AssistantHeaderProps) {
  const { resetConversation, loading } = useAssistant();
  const isPage = variant === 'page';

  const iconButtonClass =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900 disabled:opacity-50';

  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-200/70 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <GraduationCap className="h-5 w-5 text-blue-500" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">A+ Mentality Assistant</p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            Logged in · A+ Mentality
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>online</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isPage ? (
          <div
            className="mr-1 hidden items-center rounded-full border border-slate-200 bg-white/70 p-0.5 sm:flex"
            role="group"
            aria-label="View mode"
          >
            <span className="rounded-full bg-blue-500 px-3 py-1 text-xs font-semibold text-white">
              Full-Page View
            </span>
            <button
              type="button"
              onClick={onDockedWidget}
              className="rounded-full px-3 py-1 text-xs font-semibold text-slate-600 transition hover:text-slate-900"
            >
              Docked Widget View
            </button>
          </div>
        ) : null}

        <a
          href="mailto:support@aplusmentality.com"
          className={iconButtonClass}
          aria-label="Contact support"
          title="Contact support"
        >
          <Mail className="h-4.5 w-4.5" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => void resetConversation()}
          disabled={loading}
          className={iconButtonClass}
          aria-label="Start a new conversation"
          title="New conversation"
        >
          <RefreshCw className={cn('h-4.5 w-4.5', loading && 'animate-spin')} aria-hidden="true" />
        </button>
        {isPage ? null : onExpand ? (
          <button
            type="button"
            onClick={onExpand}
            className={iconButtonClass}
            aria-label="Open full-page assistant"
            title="Open full-page view"
          >
            <Maximize2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        ) : null}
        {!isPage && onClose ? (
          <button
            type="button"
            onClick={onClose}
            className={iconButtonClass}
            aria-label="Close assistant"
            title="Close"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
