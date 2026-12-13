import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { useUser } from '@clerk/nextjs';
import { RoleFreshnessSync } from '@/components/auth/role-freshness-sync';

const refresh = vi.fn();
const reload = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => '/student',
}));

vi.mock('@clerk/nextjs', () => ({
  useUser: vi.fn(),
}));

function setClerkUser(metadata: Record<string, unknown>) {
  vi.mocked(useUser).mockReturnValue({
    user: { id: 'user_1', publicMetadata: metadata, reload },
    isLoaded: true,
    isSignedIn: true,
  } as unknown as ReturnType<typeof useUser>);
}

describe('RoleFreshnessSync', () => {
  beforeEach(() => {
    refresh.mockClear();
    reload.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('reloads the Clerk user on mount and refreshes when the fresh role differs from the server role', async () => {
    setClerkUser({ role: 'STUDENT', institutionId: 'uni-1' });
    reload.mockResolvedValue({
      id: 'user_1',
      publicMetadata: { role: 'TUTOR', institutionId: 'uni-1' },
    });

    render(<RoleFreshnessSync role="STUDENT" institutionId="uni-1" />);

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('does not refresh when the fresh Clerk role already matches the server role', async () => {
    setClerkUser({ role: 'STUDENT', institutionId: 'uni-1' });
    reload.mockResolvedValue({
      id: 'user_1',
      publicMetadata: { role: 'STUDENT', institutionId: 'uni-1' },
    });

    render(<RoleFreshnessSync role="STUDENT" institutionId="uni-1" />);

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    // Flush the post-reload comparison microtasks.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not refresh when Clerk metadata has no role', async () => {
    setClerkUser({});
    reload.mockResolvedValue({ id: 'user_1', publicMetadata: {} });

    render(<RoleFreshnessSync role="STUDENT" />);

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(refresh).not.toHaveBeenCalled();
  });
});
