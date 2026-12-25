"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useAuth } from "@clerk/nextjs"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { cn } from "@/lib/utils"

interface ThemeToggleProps {
  className?: string
  /**
   * When provided, the toggle does not call Clerk's useAuth(). Public pages
   * pass the server-resolved value because MATERIALS_E2E mode bypasses
   * ClerkProvider (app/layout.tsx) and useAuth() throws without it.
   */
  isSignedIn?: boolean
}

interface ThemeToggleBaseProps {
  className?: string
  isSignedIn: boolean
}

function ThemeToggleBase({ className, isSignedIn }: ThemeToggleBaseProps) {
  const { setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, [])

  const handleThemeChange = React.useCallback(
    async (theme: string) => {
      setTheme(theme)
      if (isSignedIn) {
        try {
          await fetch("/api/users/me/theme", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ theme }),
          })
        } catch (error) {
          console.error("Failed to sync theme to database:", error)
        }
      }
    },
    [setTheme, isSignedIn]
  )

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label="Toggle theme" className={cn("h-11 w-11 opacity-0", className)}>
        <span className="sr-only">Toggle theme</span>
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={cn("h-11 w-11 text-foreground dark:text-slate-200", className)}>
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleThemeChange("light")}>Light</DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleThemeChange("dark")}>Dark</DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleThemeChange("system")}>System</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeToggleWithClerk({ className }: { className?: string }) {
  const { isSignedIn } = useAuth()
  return <ThemeToggleBase className={className} isSignedIn={Boolean(isSignedIn)} />
}

export function ThemeToggle({ className, isSignedIn }: ThemeToggleProps = {}) {
  // Only mount the Clerk-aware variant when the caller did not resolve
  // auth itself. This keeps public/e2e pages free of Clerk context hooks.
  if (isSignedIn !== undefined) {
    return <ThemeToggleBase className={className} isSignedIn={isSignedIn} />
  }
  return <ThemeToggleWithClerk className={className} />
}
