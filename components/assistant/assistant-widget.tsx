'use client';

// Floating docked widget (Mode 1). Consumes AssistantProvider state so the
// conversation continues seamlessly in the full-page /assistant view.
// Auto-hidden on /assistant itself — never two chatbots at once.
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { GraduationCap, X } from 'lucide-react';
import { ClientPortal } from '@/components/ui/portal';
import { AssistantShell } from './assistant-shell';
import { useAssistant } from './assistant-context';
import { cn } from '@/lib/utils';

interface AssistantWidgetProps {
  userRole?: string | null;
}

export function AssistantWidget({ userRole }: AssistantWidgetProps) {
  const { open, setOpen, loading } = useAssistant();
  const pathname = usePathname();
  const onAssistantPage = pathname?.startsWith('/assistant') ?? false;

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, loading, setOpen]);

  if (onAssistantPage) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="fixed right-4 bottom-24 z-[55] flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg transition hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 active:scale-95 md:right-6 md:bottom-6 md:h-14 md:w-14"
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={open}
      >
        {open ? (
          <X className="h-5 w-5 md:h-6 md:w-6" aria-hidden="true" />
        ) : (
          <GraduationCap className="h-5 w-5 md:h-6 md:w-6" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <ClientPortal>
          <div
            className={cn(
              'fixed right-4 bottom-40 z-[56] flex h-[600px] max-h-[70dvh] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl sm:w-[420px]',
              'md:right-6 md:bottom-24 md:max-h-[85vh]',
            )}
            role="dialog"
            aria-label="AI Assistant"
          >
            <AssistantShell variant="widget" userRole={userRole} />
          </div>
        </ClientPortal>
      ) : null}
    </>
  );
}
