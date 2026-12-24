/**
 * Compact placeholder matching Clerk's SignIn/SignUp input layout so the right
 * panel of the split-screen auth card never appears blank while Clerk loads.
 */
export function AuthFormFallback() {
  return (
    <div
      className="w-full space-y-2.5 animate-pulse"
      role="status"
      aria-label="Loading authentication form"
    >
      {/* Social button placeholder */}
      <div className="h-11 w-full rounded-lg border border-border bg-slate-100/80 dark:bg-muted/60" />

      {/* Divider placeholder */}
      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-border" />
        <span className="h-2.5 w-6 rounded bg-slate-200/80 dark:bg-muted" />
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* Email input placeholder */}
      <div className="space-y-1.5">
        <div className="h-3 w-24 rounded bg-slate-200/80 dark:bg-muted" />
        <div className="h-11 w-full rounded-lg border border-border bg-slate-100/80 dark:bg-muted/60" />
      </div>

      {/* Submit button placeholder */}
      <div className="h-11 w-full rounded-lg bg-blue-500/25" />
    </div>
  );
}
