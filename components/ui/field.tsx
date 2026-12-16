import * as React from "react"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"

interface FieldProps {
  /** Visible label text. Rendered via the shared Label primitive. */
  label?: React.ReactNode
  /** `id` of the control — wires the label (and helper/error descriptions). */
  htmlFor?: string
  /** Helper text shown under the control when there is no error. */
  helperText?: React.ReactNode
  /** Validation error. When set, it replaces helper text and marks the control invalid. */
  error?: React.ReactNode
  required?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * Standard form-field layout: label, control, helper/error text on one
 * spacing rhythm. When given a single element child, clones it to attach
 * `aria-invalid` / `aria-describedby` so errors are announced correctly.
 */
function Field({ label, htmlFor, helperText, error, required, className, children }: FieldProps) {
  const autoId = React.useId()
  const helperId = helperText && !error ? `${autoId}-helper` : undefined
  const errorId = error ? `${autoId}-error` : undefined
  const describedBy = [helperId, errorId].filter(Boolean).join(" ") || undefined

  let control = children
  if (error && React.isValidElement(children)) {
    control = React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
      "aria-invalid": true,
      "aria-describedby": describedBy,
    })
  } else if (describedBy && React.isValidElement(children)) {
    control = React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
      "aria-describedby": describedBy,
    })
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-destructive">
              *
            </span>
          )}
        </Label>
      )}
      {control}
      {error ? (
        <p id={errorId} role="alert" className="text-caption text-destructive">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-caption text-muted-foreground">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}

export { Field }
export type { FieldProps }
