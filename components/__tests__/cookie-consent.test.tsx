import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import CookieConsentModal from '@/components/CookieConsentModal';

const KEY = 'aplusmentality_cookie_consent';

beforeEach(() => {
  localStorage.clear();
});

describe('CookieConsentModal', () => {
  it('shows immediately when no consent is stored (no artificial delay)', async () => {
    render(<CookieConsentModal />);
    expect(await screen.findByText('Manage Cookies')).toBeInTheDocument();
  });

  it('writes consent synchronously on Accept All and dismisses instantly', async () => {
    render(<CookieConsentModal />);
    fireEvent.click(await screen.findByRole('button', { name: /Accept All/i }));

    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as {
      accepted: boolean;
      categories: string[];
    };
    expect(stored.accepted).toBe(true);
    expect(stored.categories).toContain('essential');
    await waitFor(() => {
      expect(screen.queryByText('Manage Cookies')).not.toBeInTheDocument();
    });
  });

  it('does not render for returning visitors with stored consent (no flash)', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ accepted: true, categories: ['essential'], date: new Date().toISOString() }),
    );
    render(<CookieConsentModal />);
    expect(screen.queryByText('Manage Cookies')).not.toBeInTheDocument();
    // Give layout effects a chance to (not) reveal it.
    await waitFor(() => {
      expect(screen.queryByText('Manage Cookies')).not.toBeInTheDocument();
    });
  });
});
