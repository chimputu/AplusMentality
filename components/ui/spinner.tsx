import { Loader2 } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const spinnerVariants = cva("animate-spin shrink-0", {
  variants: {
    size: {
      sm: "size-3.5",
      default: "size-4",
      lg: "size-6",
    },
  },
  defaultVariants: {
    size: "default",
  },
})

export interface SpinnerProps extends VariantProps<typeof spinnerVariants> {
  className?: string
  /** Accessible label. When set, rendered as visually-hidden text alongside the icon. */
  label?: string
}

function Spinner({ className, size, label }: SpinnerProps) {
  return (
    <>
      <Loader2 aria-hidden="true" className={cn(spinnerVariants({ size }), className)} />
      {label && <span className="sr-only">{label}</span>}
    </>
  )
}

export { Spinner, spinnerVariants }
