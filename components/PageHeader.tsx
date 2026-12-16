import { ReactNode } from 'react';
import Link from 'next/link';
import { Plus, ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    href: string;
    icon?: ReactNode;
  };
  backLink?: {
    href: string;
    label: string;
  };
}

export default function PageHeader({ title, description, action, backLink }: PageHeaderProps) {
  return (
    <div>
      {/* Back Link */}
      {backLink && (
        <Link
          href={backLink.href}
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground dark:hover:text-foreground mb-4 transition text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLink.label}
        </Link>
      )}

      {/* Header with consistent styling */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-muted-foreground text-sm mt-0.5">
              {description}
            </p>
          )}
        </div>
        {action && (
          <Link
            href={action.href}
            className="inline-flex min-h-11 items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg shadow-sm hover:bg-primary-hover transition text-sm font-medium whitespace-nowrap"
          >
            {action.icon || <Plus className="w-4 h-4" />}
            {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}