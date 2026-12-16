'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { ClientPortal } from '@/components/ui/portal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

const dialogSizeClasses: Record<DialogSize, string> = {
  sm: 'max-w-md',
  // Remap the generic size names onto the page-container width tokens.
  md: 'max-w-narrow',
  lg: 'max-w-prose',
  xl: 'max-w-4xl',
};

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name when no DialogHeader title is rendered inside. */
  ariaLabel?: string;
  size?: DialogSize;
  hideCloseButton?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Generic modal shell: portal, backdrop, Escape/backdrop close, body
 * scroll-lock, entrance animation, and the standard panel surface.
 * Body/header/footer composition is left to the caller (see DialogHeader,
 * DialogBody, DialogFooter); ConfirmModal is built on top of this shell.
 */
function Dialog({
  open,
  onOpenChange,
  ariaLabel = 'Dialog',
  size = 'md',
  hideCloseButton = false,
  className,
  children,
}: DialogProps) {
  // Prevent body scroll when modal is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onOpenChange(false);
    }
  };

  const shouldReduceMotion = useReducedMotion();

  return (
    <ClientPortal>
      <AnimatePresence>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={handleBackdropClick}
          >
            {/* Backdrop */}
            <motion.div
              className="absolute inset-0 bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
            />

            {/* Panel */}
            <motion.div
              className={cn(
                'relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-modal border border-border bg-card text-card-foreground shadow-popover',
                dialogSizeClasses[size],
                className
              )}
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
            >
              {!hideCloseButton && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close dialog"
                  className="absolute right-2 top-2 rounded-full"
                >
                  <X />
                </Button>
              )}
              {children}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ClientPortal>
  );
}

function DialogHeader({
  title,
  description,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5 px-6 pt-6', className)}>
      <h2 className="text-h2 font-semibold tracking-tight text-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

function DialogBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('px-6 py-4', className)}>{children}</div>;
}

function DialogFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 px-6 pb-6 pt-2 sm:flex-row sm:justify-end', className)}
    >
      {children}
    </div>
  );
}

export { Dialog, DialogHeader, DialogBody, DialogFooter };
