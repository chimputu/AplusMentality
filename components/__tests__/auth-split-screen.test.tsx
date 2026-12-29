import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';
import { authCardAppearance } from '@/lib/clerk/appearance';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src, className }: { alt: string; src: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={src} className={className} />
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

describe('full-bleed split-screen auth shell', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders the brand showcase panel and marks Sign In active in sign-in mode', () => {
    stubMatchMedia();
    render(
      <AuthGlassShell mode="sign-in">
        <div data-testid="clerk-embed">Clerk SignIn Widget</div>
      </AuthGlassShell>,
    );

    const showcase = screen.getByRole('complementary');
    expect(showcase.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByText(/Master Your/)).toBeTruthy();
    expect(screen.getByText('Curated Courses & Past Papers')).toBeTruthy();
    expect(screen.getByText('Smart Practice Assessments')).toBeTruthy();
    expect(screen.getByText('Verified University Tutors')).toBeTruthy();
    expect(screen.getByText('Used across 9+ Zambian universities')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Back to Home/i }).getAttribute('href')).toBe('/');

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeTruthy();
    expect(screen.getByTestId('clerk-embed')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toBeTruthy();

    expect(authCardAppearance.elements.card.padding).toBe('0');
    expect(authCardAppearance.elements.header.display).toBe('none');
    expect(authCardAppearance.elements.footer.display).toBe('none');

    const signInTab = screen.getByRole('tab', { name: 'Sign In' });
    const registerTab = screen.getByRole('tab', { name: 'Register' });
    expect(signInTab.getAttribute('aria-selected')).toBe('true');
    expect(signInTab.getAttribute('href')).toBe('/sign-in');
    expect(registerTab.getAttribute('aria-selected')).toBe('false');
    expect(registerTab.getAttribute('href')).toBe('/sign-up');
  });

  it('marks Register active and shows create-account heading in sign-up mode', () => {
    stubMatchMedia();
    render(
      <AuthGlassShell mode="sign-up">
        <div data-testid="clerk-embed">Clerk SignUp Widget</div>
      </AuthGlassShell>,
    );

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeTruthy();
    expect(screen.getByTestId('clerk-embed')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Register' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Sign In' }).getAttribute('aria-selected')).toBe('false');
  });
});
