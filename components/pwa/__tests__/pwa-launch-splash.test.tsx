import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    useReducedMotion: () => true,
  };
});

import { PwaLaunchSplash } from '../pwa-launch-splash';

describe('PwaLaunchSplash', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.sessionStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    delete (window.navigator as Navigator & { standalone?: boolean }).standalone;
  });

  it('does not render in regular browser mode', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    render(<PwaLaunchSplash />);
    expect(screen.queryByRole('status', { name: 'Loading A+ Mentality' })).not.toBeInTheDocument();
  });

  it('renders once per session in standalone PWA mode and hides after completion', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));

    const { unmount } = render(<PwaLaunchSplash />);
    expect(screen.getByRole('status', { name: 'Loading A+ Mentality' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(screen.queryByRole('status', { name: 'Loading A+ Mentality' })).not.toBeInTheDocument();

    unmount();

    // Re-mounting in the same session should not show it again
    render(<PwaLaunchSplash />);
    expect(screen.queryByRole('status', { name: 'Loading A+ Mentality' })).not.toBeInTheDocument();
  });
});
