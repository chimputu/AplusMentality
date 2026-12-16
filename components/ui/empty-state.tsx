import * as React from "react"
import { cn } from "@/lib/utils"

export interface EmptyStateProps {
  /** Icon node (e.g. `<Inbox className="size-6" />`), rendered in a muted circle. */
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** Call-to-action node(s) rendered under the description (typically a Button). */
  action?: React.ReactNode
  className?: string
}

function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-10 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-6">
          {icon}
        </div>
      )}
      <p className="text-h3 font-semibold text-foreground">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  )
}

export { EmptyState }
