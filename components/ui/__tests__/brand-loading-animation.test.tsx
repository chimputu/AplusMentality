import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ reducedMotion: false }));

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return {
    ...actual,
    useReducedMotion: () => mocks.reducedMotion,
  };
});

import { BrandLoadingAnimation } from '../brand-loading-animation';

describe('BrandLoadingAnimation', () => {
  beforeEach(() => {
    mocks.reducedMotion = false;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('renders the A+ Mentality wordmark parts', () => {
    render(<BrandLoadingAnimation />);
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('+')).toBeInTheDocument();
    expect(screen.getByText('Mentality')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading A+ Mentality');
  });

  it('calls onComplete once after the full sequence (~2.4s)', () => {
    const onComplete = vi.fn();
    render(<BrandLoadingAnimation onComplete={onComplete} />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onComplete).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('loopCircling never completes on its own (loading.tsx mode)', () => {
    const onComplete = vi.fn();
    render(<BrandLoadingAnimation loopCircling onComplete={onComplete} />);
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(onComplete).not.toHaveBeenCalled();
    // Wordmark stays mounted while circling loops.
    expect(screen.getByText('Mentality')).toBeInTheDocument();
  });

  it('reduced motion: quick fade path completes at ~0.3s', () => {
    mocks.reducedMotion = true;
    const onComplete = vi.fn();
    render(<BrandLoadingAnimation onComplete={onComplete} />);
    expect(screen.getByText(/Mentality/)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onComplete).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
