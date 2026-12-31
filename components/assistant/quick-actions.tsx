'use client';

// Quick-action cards shown in the welcome state. Uniform white cards with
// light-blue icon tiles (no pastel variants, no sparkle icon).
import { BookOpen, CalendarClock, ChevronRight, Compass, FileEdit, type LucideIcon } from 'lucide-react';
import { useAssistant } from './assistant-context';

interface QuickAction {
  title: string;
  subtitle: string;
  prompt: string;
  icon: LucideIcon;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: 'Show my courses',
    subtitle: 'View your active classes',
    prompt: 'Show my courses',
    icon: BookOpen,
  },
  {
    title: "What's due soon?",
    subtitle: 'Check upcoming deadlines',
    prompt: "What's due soon?",
    icon: CalendarClock,
  },
  {
    title: 'Explore other universities',
    subtitle: 'Browse institutions',
    prompt: 'Explore other universities',
    icon: Compass,
  },
  {
    title: 'Take an assessment',
    subtitle: 'Test your skills',
    prompt: 'Take an assessment',
    icon: FileEdit,
  },
];

export function QuickActionsGrid() {
  const { sendMessage, loading } = useAssistant();

  return (
    <div role="region" aria-label="Quick actions">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(action.prompt)}
              className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {action.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{action.subtitle}</span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
