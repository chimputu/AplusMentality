import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PostAuthTransition } from '../post-auth-transition';

describe('PostAuthTransition', () => {
  it('renders children directly with no loading splash overlay', () => {
    render(
      <PostAuthTransition>
        <div data-testid="dashboard">Dashboard</div>
      </PostAuthTransition>,
    );

    expect(screen.getByTestId('dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('brand-splash')).not.toBeInTheDocument();
  });

  it('strips legacy ?welcome=1 query parameter without blocking children', async () => {
    window.history.replaceState(null, '', '/student?welcome=1&tab=courses');

    render(
      <PostAuthTransition>
        <div data-testid="dashboard">Dashboard</div>
      </PostAuthTransition>,
    );

    expect(screen.getByTestId('dashboard')).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.search).toBe('?tab=courses');
    });
  });
});
