import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('@/components/Logo', () => ({
  Logo: () => <span data-testid="logo-mock">A+ Mentality</span>,
}));

vi.mock('@/components/ui/theme-toggle', () => ({
  ThemeToggle: () => <button type="button">Theme</button>,
}));

function stubMatchMedia() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe('split-screen auth shell', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders the showcase panel and marks Sign In active in sign-in mode', () => {
    stubMatchMedia();
    render(
      <AuthGlassShell mode="sign-in">
        <div data-testid="clerk-embed">Clerk SignIn Widget</div>
      </AuthGlassShell>,
    );

    expect(screen.getByText('Master Your University Journey.')).toBeTruthy();
    expect(
      screen.getByText(
        'All-in-one academic platform for Zambian university students, lecturers, and tutors.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('AI Study Assistant')).toBeTruthy();
    expect(screen.getByText('24/7 smart tutoring and exam prep')).toBeTruthy();
    expect(screen.getByText('Curated Courses & Past Papers')).toBeTruthy();
    expect(screen.getByText('Slides, video lectures, and real exam papers')).toBeTruthy();
    expect(screen.getByText('Verified Tutors & Assessments')).toBeTruthy();
    expect(screen.getByText('Interactive quizzes and academic mentorship')).toBeTruthy();
    expect(screen.getByText('Trusted across Zambian Universities')).toBeTruthy();
    expect(screen.getByTestId('clerk-embed')).toBeTruthy();

    const signInTab = screen.getByRole('tab', { name: 'Sign In' });
    const registerTab = screen.getByRole('tab', { name: 'Register' });
    expect(signInTab.getAttribute('aria-selected')).toBe('true');
    expect(signInTab.getAttribute('href')).toBe('/sign-in');
    expect(registerTab.getAttribute('aria-selected')).toBe('false');
    expect(registerTab.getAttribute('href')).toBe('/sign-up');
  });

  it('marks Register active in sign-up mode', () => {
    stubMatchMedia();
    render(
      <AuthGlassShell mode="sign-up">
        <div data-testid="clerk-embed">Clerk SignUp Widget</div>
      </AuthGlassShell>,
    );

    expect(screen.getByTestId('clerk-embed')).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Register' }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(
      screen.getByRole('tab', { name: 'Sign In' }).getAttribute('aria-selected'),
    ).toBe('false');
  });
});
