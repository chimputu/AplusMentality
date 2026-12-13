import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardLayout from '@/components/DashboardLayout';
import type { Role } from '@/generated/prisma/client';

const navState = vi.hoisted(() => ({ pathname: '/student' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navState.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@clerk/nextjs', () => ({
  UserButton: () => null,
  OrganizationSwitcher: () => null,
  useUser: () => ({ user: { fullName: 'Test Student' } }),
  // No session in shell tests — PostAuthTransition stays out of the way.
  useSession: () => ({ session: null, isLoaded: true }),
}));

vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/components/NotificationBell', () => ({ default: () => null }));
vi.mock('@/components/mobile-tab-bar', () => ({ default: () => null }));
vi.mock('@/components/offline-detector', () => ({ OfflineDetector: () => null }));

const roleCases: Array<[Role, string]> = [
  ['STUDENT', 'Student'],
  ['TUTOR', 'Tutor'],
  ['LECTURER', 'Lecturer'],
  ['ADMIN', 'Admin'],
  ['SUPER_ADMIN', 'Platform Owner'],
];

describe('DashboardLayout shared shell', () => {
  beforeEach(() => {
    navState.pathname = '/student';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((media: string) => ({
        matches: false,
        media,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it.each(roleCases)('renders the shared shell and role navigation for %s', (role, label) => {
    render(
      <DashboardLayout role={role}>
        <h1>Workspace content</h1>
      </DashboardLayout>,
    );

    expect(screen.getByRole('complementary', { name: `${label} navigation` })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveClass('sticky', 'top-0', 'z-30');
    expect(screen.getByRole('main')).toHaveClass('dashboard-content', 'px-4', 'sm:px-6');
  });

  it('toggles the desktop sidebar between expanded and collapsed widths', () => {
    render(
      <DashboardLayout role="STUDENT">
        <p>Workspace content</p>
      </DashboardLayout>,
    );

    const sidebar = screen.getByRole('complementary', { name: 'Student navigation' });
    expect(sidebar).toHaveClass('w-64');
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(sidebar).toHaveClass('w-20');
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });

  it('locks page scrolling and closes the mobile drawer with Escape', async () => {
    render(
      <DashboardLayout role="STUDENT">
        <p>Workspace content</p>
      </DashboardLayout>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Student navigation' });
    expect(drawer).toHaveClass('fixed', 'inset-y-0', 'z-50');
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Student navigation' })).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');
  });

  it('closes the mobile drawer when the backdrop or a navigation link is selected', () => {
    const { container } = render(
      <DashboardLayout role="STUDENT">
        <p>Workspace content</p>
      </DashboardLayout>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const backdrop = container.querySelector('button.fixed.inset-0.z-40');
    expect(backdrop).toBeInTheDocument();
    fireEvent.click(backdrop!);
    expect(screen.queryByRole('dialog', { name: 'Student navigation' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Student navigation' });
    fireEvent.click(within(drawer).getByRole('link', { name: 'My Courses' }));
    expect(screen.queryByRole('dialog', { name: 'Student navigation' })).not.toBeInTheDocument();
  });

  it('hides the Organisation scope section and page padding on /assistant', () => {
    navState.pathname = '/assistant';
    render(
      <DashboardLayout role="SUPER_ADMIN">
        <p>Assistant workspace</p>
      </DashboardLayout>,
    );

    // No "All Universities" card / Organisation selector in the sidebar.
    expect(screen.queryByText('All Universities')).not.toBeInTheDocument();
    expect(screen.queryByText('Organization')).not.toBeInTheDocument();
    expect(screen.queryByText('Manage Organisations')).not.toBeInTheDocument();
    // Workspace fills the content area without dashboard page padding.
    const main = screen.getByRole('main');
    expect(main).not.toHaveClass('px-4');
    expect(main).not.toHaveClass('py-6');
  });

  it('renders the Profile link in the sidebar and Profile as the header title on /profile', () => {
    navState.pathname = '/profile';
    render(
      <DashboardLayout role="SUPER_ADMIN">
        <p>Profile workspace</p>
      </DashboardLayout>,
    );

    const sidebar = screen.getByRole('complementary', { name: 'Platform Owner navigation' });
    expect(within(sidebar).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  it('renders the header search as an attached-segment pill', () => {
    render(
      <DashboardLayout role="STUDENT">
        <p>Workspace content</p>
      </DashboardLayout>,
    );

    const input = screen.getByPlaceholderText('Search...');
    const form = input.closest('form');
    expect(form).not.toBeNull();
    // Input shell is the rounded-left pill segment...
    const shell = input.closest('div[class*="rounded-l-full"]');
    expect(shell).toBeInTheDocument();
    // ...and the submit button is attached as the rounded-right segment.
    const submit = form!.querySelector('button[type="submit"]');
    expect(submit).toHaveClass('rounded-r-full');
    expect(submit).toHaveClass('w-14');
  });

  it('keeps the sidebar footer compact with sized user typography', () => {
    render(
      <DashboardLayout role="STUDENT">
        <p>Workspace content</p>
      </DashboardLayout>,
    );

    const collapse = screen.getByRole('button', { name: 'Collapse sidebar' });
    expect(collapse).toHaveClass('h-7', 'w-7');
    expect(collapse).not.toHaveClass('min-h-11');
    const name = screen.getByText('Test Student');
    expect(name).toHaveClass('text-xs', 'leading-tight', 'font-semibold');
    const roleLabels = screen.getAllByText('Student');
    expect(
      roleLabels.some((el) => el.className.includes('text-[10px]') && el.className.includes('leading-tight')),
    ).toBe(true);
  });
});