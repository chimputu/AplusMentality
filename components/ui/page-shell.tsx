import * as React from "react"
import { cn } from "@/lib/utils"

export type PageShellSize = "wide" | "page" | "narrow" | "prose" | "full"

const sizeClasses: Record<PageShellSize, string> = {
  wide: "max-w-wide",
  page: "max-w-page",
  narrow: "max-w-narrow",
  prose: "max-w-prose",
  full: "max-w-none",
}

export interface PageShellProps {
  /** Container width token. `page` (72rem) is the default dashboard/page width. */
  size?: PageShellSize
  className?: string
  children: React.ReactNode
}

/**
 * Standard page container: centered width token + one horizontal-padding /
 * vertical-rhythm scale shared by every screen.
 */
function PageShell({ size = "page", className, children }: PageShellProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8",
        sizeClasses[size],
        className
      )}
    >
      {children}
    </div>
  )
}

export interface PageHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  /** Actions (typically Buttons) rendered opposite the title on wide screens. */
  actions?: React.ReactNode
  className?: string
}

/** Standard page title block. Always renders the page's single `h1`. */
function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-h1 font-bold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export { PageShell, PageHeader }
