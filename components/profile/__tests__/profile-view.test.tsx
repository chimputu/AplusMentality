import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileView, type ProfileViewProps } from '../profile-view';

const { pushMock, signOutMock, setThemeMock, toastSuccessMock, toastErrorMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  signOutMock: vi.fn(async () => undefined),
  setThemeMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock('@clerk/nextjs', () => ({
  useClerk: () => ({ signOut: signOutMock }),
  useUser: () => ({ user: { reload: vi.fn(async () => undefined) } }),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'system', setTheme: setThemeMock, systemTheme: 'light' }),
}));

vi.mock('sonner', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}));

const fetchMock = vi.fn();

const baseProps: ProfileViewProps = {
  fullName: 'Kafiswe G. Chimputu',
  email: 'kafiswe@example.com',
  imageUrl: null,
  roleLabel: 'Platform Owner',
  subtitle: 'All Universities · Platform Scope',
  institutionName: 'Not set',
  twoFactorEnabled: true,
  sessions: [
    {
      id: 'sess_current',
      isCurrent: true,
      deviceLabel: 'Desktop · Chrome',
      locationLabel: 'Lusaka, Zambia',
      lastActiveAt: Date.now(),
    },
    {
      id: 'sess_other',
      isCurrent: false,
      deviceLabel: 'Mobile · Safari',
      locationLabel: 'Kitwe, Zambia',
      lastActiveAt: Date.now(),
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
  vi.stubGlobal('fetch', fetchMock);
});

describe('ProfileView', () => {
  it('renders the header card, initials avatar, role badge, subtitle, and Personal Info by default', () => {
    render(<ProfileView {...baseProps} />);

    expect(screen.getByText('Kafiswe G. Chimputu')).toBeInTheDocument();
    expect(screen.getByText('Platform Owner')).toBeInTheDocument();
    expect(screen.getByText('All Universities · Platform Scope')).toBeInTheDocument();
    expect(screen.getByText('KG')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Profile/i })).toBeInTheDocument();

    const personalTab = screen.getByRole('tab', { name: 'Personal Info' });
    expect(personalTab).toHaveAttribute('aria-selected', 'true');
    expect(personalTab.className).toContain('text-primary');
    expect(personalTab.className).toContain('border-b-2');

    expect(screen.getByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toBeDisabled();
    expect(screen.getByLabelText('Email Address')).toHaveValue('kafiswe@example.com');
    expect(screen.getByLabelText('Role')).toHaveValue('Platform Owner');

    expect(screen.getByText('Account & Security')).toBeInTheDocument();
    expect(screen.getByText('Enabled')).toBeInTheDocument();
    expect(screen.getByText('Clerk Authentication')).toBeInTheDocument();
    expect(screen.getByText('Synced')).toBeInTheDocument();
    expect(screen.getByText('Desktop · Chrome')).toBeInTheDocument();
    expect(screen.getByText('Current session')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign Out' })).toBeInTheDocument();
  });

  it('switches tabs cleanly to Security, Notifications, and Preferences panels', async () => {
    render(<ProfileView {...baseProps} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Security' }));
    expect(screen.getByText(/managed securely by Clerk/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Full Name')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Notifications' }));
    const emailSwitch = screen.getByRole('switch', { name: 'Email notifications' });
    expect(emailSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(emailSwitch);
    expect(emailSwitch).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(screen.getByRole('tab', { name: 'Preferences' }));
    fireEvent.click(screen.getByRole('radio', { name: /Dark/i }));
    expect(setThemeMock).toHaveBeenCalledWith('dark');
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/users/me/theme',
        expect.objectContaining({ method: 'PUT' }),
      ),
    );
  });

  it('Edit Profile toggles editing and Save Changes PATCHes the split name with success feedback', async () => {
    render(<ProfileView {...baseProps} />);

    const nameInput = screen.getByLabelText('Full Name');
    const saveButton = screen.getByRole('button', { name: 'Save Changes' });
    expect(saveButton).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    expect(nameInput).not.toBeDisabled();
    expect(saveButton).not.toBeDisabled();

    fireEvent.change(nameInput, { target: { value: 'Kafiswe Chimputu' } });
    fireEvent.click(saveButton);

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: 'Kafiswe', lastName: 'Chimputu' }),
      }),
    );
    expect(await screen.findByText('Changes saved')).toBeInTheDocument();
    expect(toastSuccessMock).toHaveBeenCalled();
    // Header reflects the saved name and the form locks again.
    expect(screen.getByRole('heading', { name: 'Kafiswe Chimputu' })).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toBeDisabled();
  });

  it('Sign Out is wired to Clerk signOut and redirects to sign-in', async () => {
    render(<ProfileView {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));

    await waitFor(() => expect(signOutMock).toHaveBeenCalled());
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/sign-in'));
  });

  it('shows a slate Disabled pill when two-factor is off', () => {
    render(<ProfileView {...baseProps} twoFactorEnabled={false} sessions={[]} />);

    expect(screen.getByText('Disabled')).toBeInTheDocument();
    expect(screen.getByText('No active session details available.')).toBeInTheDocument();
  });
});
