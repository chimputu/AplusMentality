import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';
import { authCardAppearance } from '@/lib/clerk/appearance';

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

    const wrapper = screen.getByRole('main').parentElement?.parentElement as HTMLElement;
    const card = wrapper.firstElementChild as HTMLElement;
    const showcase = screen.getByRole('complementary');
    const authPanel = screen.getByRole('main');

    expect(wrapper.className).toContain('min-h-screen');
    expect(wrapper.className).toContain('p-3');
    expect(wrapper.className).toContain('sm:p-4');
    expect(card.className).toContain('max-w-[800px]');
    expect(card.className).toContain('overflow-hidden');
    expect(card.className).not.toMatch(/min-h-/);
    expect(showcase.className).toContain('p-5');
    expect(showcase.className).toContain('lg:p-5');
    expect((showcase.firstElementChild as HTMLElement).className).toContain('mb-3');
    expect(authPanel.className).toContain('p-4');
    expect(authPanel.className).toContain('sm:p-5');
    expect(authPanel.className).toContain('lg:p-5');
    expect(screen.getByRole('tablist').className).toContain('mb-3.5');
    expect(screen.getByRole('tab', { name: 'Sign In' }).className).toContain('min-h-[44px]');
    expect(screen.getByRole('tab', { name: 'Sign In' }).className).toContain('py-1.5');
    const featureRows = showcase.querySelectorAll('li');
    expect(featureRows).toHaveLength(3);
    featureRows.forEach((row) => {
      expect(row.className).toContain('px-2.5');
      expect(row.className).toContain('py-2');
    });
    expect(
      screen.getByRole('heading', { name: 'Master Your University Journey.' }).className,
    ).toContain('text-xl');
    expect(screen.getByText('24/7 smart tutoring and exam prep').className).toContain(
      'text-xs',
    );
    expect(screen.getByText('24/7 smart tutoring and exam prep').className).toContain(
      'whitespace-nowrap',
    );
    expect(screen.getByRole('link', { name: 'Terms of Service' }).className).toContain(
      'whitespace-nowrap',
    );
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' }).parentElement?.className,
    ).toContain('whitespace-nowrap');
    expect(authCardAppearance.elements.card.padding).toBe('0');
    expect(authCardAppearance.elements.header.marginBottom).toBe('0.5rem');
    expect(authCardAppearance.elements.dividerRow.margin).toBe('0.625rem 0');
    expect(authCardAppearance.elements.formFieldRow.marginBottom).toBe('0.5rem');
    screen.getAllByText('University Platform').forEach((el) => {
      expect(el.className).not.toContain('ml-[42px]');
    });
    expect(authCardAppearance.elements.footer.display).toBe('none');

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
