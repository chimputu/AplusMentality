'use client';

import { AlertTriangle } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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
  const isDestructive = variant === 'destructive';
  const handleClose = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} ariaLabel={title} size="sm">
      <div className="p-6">
        {/* Icon */}
        <div
          className={cn(
            'mx-auto mb-4 flex size-12 items-center justify-center rounded-full',
            isDestructive ? 'bg-destructive/10 text-destructive' : 'bg-primary-light text-primary'
          )}
        >
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>

        {/* Title */}
        <h2 className="mb-2 text-center text-h2 font-semibold text-foreground">{title}</h2>

        {/* Description */}
        <p className="mb-6 text-center text-sm text-muted-foreground">{description}</p>

        {children && <div className="mb-6">{children}</div>}

        {/* Buttons */}
        <div className="flex gap-3">
          <Button type="button" variant="outline" className="flex-1" onClick={handleClose}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? 'destructive' : 'default'}
            className="flex-1"
            disabled={confirmButtonDisabled}
            onClick={() => {
              onConfirm();
              handleClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
