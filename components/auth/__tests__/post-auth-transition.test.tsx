import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  session: { id: 'sess_new' } as { id: string } | null,
  isLoaded: true,
}));

vi.mock('@clerk/nextjs', () => ({
  useSession: () => ({ session: mocks.session, isLoaded: mocks.isLoaded }),
}));

vi.mock('@/components/ui/brand-loading-animation', () => ({
  BrandLoadingAnimation: ({ onComplete }: { onComplete?: () => void }) => (
    <button type="button" onClick={onComplete}>
      brand-splash
    </button>
  ),
}));

import { PostAuthTransition } from '../post-auth-transition';

const STORAGE_KEY = 'aplus:post-auth-splash-session';

function renderWrapper() {
  return render(
    <PostAuthTransition>
      <p>dashboard content</p>
    </PostAuthTransition>,
  );
}

describe('PostAuthTransition', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mocks.session = { id: 'sess_new' };
    mocks.isLoaded = true;
    window.history.replaceState(null, '', '/student');
  });

  it('plays the splash once for a new session and records it', async () => {
    renderWrapper();
    expect(await screen.findByText('brand-splash')).toBeInTheDocument();
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('sess_new');

    fireEvent.click(screen.getByText('brand-splash'));
    await waitFor(() =>
      expect(screen.queryByText('brand-splash')).not.toBeInTheDocument(),
    );
  });

  it('does not replay for a session already recorded', async () => {
    window.sessionStorage.setItem(STORAGE_KEY, 'sess_new');
    renderWrapper();
    // Children render immediately; splash never appears.
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('brand-splash')).not.toBeInTheDocument());
  });

  it('replays when the session id changes (fresh sign-in)', async () => {
    window.sessionStorage.setItem(STORAGE_KEY, 'sess_old');
    renderWrapper();
    expect(await screen.findByText('brand-splash')).toBeInTheDocument();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('sess_new');
  });

  it('does not play without a session', async () => {
    mocks.session = null;
    renderWrapper();
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('brand-splash')).not.toBeInTheDocument());
  });

  it('?welcome=1 forces a play and is stripped from the URL', async () => {
    window.sessionStorage.setItem(STORAGE_KEY, 'sess_new');
    window.history.replaceState(null, '', '/student?welcome=1&tab=courses');
    renderWrapper();
    expect(await screen.findByText('brand-splash')).toBeInTheDocument();
    expect(window.location.search).toBe('?tab=courses');
  });

  it('?welcome=1 shows the splash immediately before Clerk session finishes loading', async () => {
    mocks.session = null;
    mocks.isLoaded = false;
    window.history.replaceState(null, '', '/admin?welcome=1');
    const { rerender } = renderWrapper();
    expect(screen.getByText('brand-splash')).toBeInTheDocument();
    expect(window.location.search).toBe('');
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();

    // Once Clerk resolves the session, it records the id without re-triggering.
    mocks.session = { id: 'sess_after_load' };
    mocks.isLoaded = true;
    rerender(
      <PostAuthTransition>
        <p>dashboard content</p>
      </PostAuthTransition>,
    );
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('sess_after_load');
  });
});
