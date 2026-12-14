'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { ClientPortal } from '@/components/ui/portal';

interface ConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'destructive' | 'default';
  onConfirm: () => void;
  confirmButtonDisabled?: boolean;
  /** Optional extra content (e.g. a picker) rendered between description and buttons. */
  children?: React.ReactNode;
}

export default function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'destructive',
  onConfirm,
  confirmButtonDisabled = false,
  children,
}: ConfirmModalProps) {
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

  const handleClose = () => onOpenChange(false);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const shouldReduceMotion = useReducedMotion();
  const isDestructive = variant === 'destructive';

  const confirmButtonClasses = isDestructive
    ? 'bg-red-600 hover:bg-red-700 text-white focus:ring-red-500'
    : 'bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500';

  const iconColor = isDestructive ? 'text-red-600' : 'text-blue-600';
  const iconBg = isDestructive ? 'bg-red-50 dark:bg-red-900/20' : 'bg-blue-50 dark:bg-blue-900/20';

  return (
    <ClientPortal>
      <AnimatePresence>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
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

            {/* Modal Card */}
            <motion.div
              className="relative w-full max-w-md bg-card rounded-xl shadow-2xl border border-border"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
            >
              {/* Close button */}
              <button
                onClick={handleClose}
                aria-label="Close dialog"
                className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="p-6">
                {/* Icon */}
                <div className={`w-12 h-12 rounded-full ${iconBg} flex items-center justify-center mx-auto mb-4`}>
                  <AlertTriangle className={`w-6 h-6 ${iconColor}`} />
                </div>

                {/* Title */}
                <h2 className="text-lg font-semibold text-foreground text-center mb-2">
                  {title}
                </h2>

                {/* Description */}
                <p className="text-sm text-muted-foreground text-center mb-6">
                  {description}
                </p>

                {children && <div className="mb-6">{children}</div>}

                {/* Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={handleClose}
                    className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground bg-card dark:bg-muted border border-border rounded-lg hover:bg-muted focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 dark:focus:ring-offset-gray-800 transition"
                  >
                    {cancelLabel}
                  </button>
                  <button
                    onClick={() => {
                      onConfirm();
                      handleClose();
                    }}
                    disabled={confirmButtonDisabled}
                    className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed ${confirmButtonClasses}`}
                  >
                    {confirmLabel}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ClientPortal>
  );
}
