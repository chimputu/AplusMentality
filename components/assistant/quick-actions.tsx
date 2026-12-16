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
    <div>
      <p className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Quick Actions
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(action.prompt)}
              className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 text-left shadow-sm transition-all hover:border-blue-300 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex shrink-0 items-center justify-center rounded-lg bg-primary-light p-2.5 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-slate-900">
                  {action.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{action.subtitle}</span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
