import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import ConfirmModal from '@/components/ui/confirm-modal';
import { Tooltip } from '@/components/ui/tooltip';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';
import { clerkProviderAppearance, liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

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

function stubMatchMedia(overrides: Record<string, boolean>) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: Boolean(overrides[query]),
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

describe('Stage 3 (Part B): Liquid Glass, reduced-transparency, portals, and Clerk auth restyling', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('LiquidGlass switches to solid opaque fallback with no backdropFilter under prefers-reduced-transparency: reduce', () => {
    stubMatchMedia({ '(prefers-reduced-transparency: reduce)': true });

    const { container } = render(
      <LiquidGlass variant="adaptive">
        <span>Readable glass content</span>
      </LiquidGlass>,
    );

    const glassEl = container.querySelector('[data-liquid-glass="true"]') as HTMLElement;
    expect(glassEl).toBeTruthy();
    expect(glassEl.dataset.glassMode).toBe('opaque');
    expect(glassEl.dataset.refract).toBe('false');
    expect(glassEl.style.backdropFilter).toBe('none');
    expect(glassEl.className).toContain('bg-card');
  });

  it('LiquidGlass disables dynamic SVG refraction under prefers-reduced-motion: reduce', () => {
    stubMatchMedia({ '(prefers-reduced-motion: reduce)': true });

    const { container } = render(
      <LiquidGlass variant="dark">
        <span>Static glass content</span>
      </LiquidGlass>,
    );

    const glassEl = container.querySelector('[data-liquid-glass="true"]') as HTMLElement;
    expect(glassEl.dataset.glassMode).toBe('simple');
    expect(glassEl.dataset.refract).toBe('false');
    expect(glassEl.className).toContain('bg-slate-950/60');
  });

  it('ConfirmModal renders via portal into document.body outside an overflow-hidden parent', () => {
    const { container } = render(
      <div data-testid="clipped-parent" className="overflow-hidden">
        <ConfirmModal
          open
          onOpenChange={vi.fn()}
          title="Confirm Action"
          description="This dialog must not be clipped."
          onConfirm={vi.fn()}
        />
      </div>,
    );

    const parent = container.querySelector('[data-testid="clipped-parent"]')!;
    const dialog = screen.getByRole('dialog', { name: 'Confirm Action' });
    expect(dialog).toBeTruthy();
    expect(parent.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
  });

  it('Tooltip renders via portal into document.body outside an overflow-hidden parent', () => {
    const { container } = render(
      <div data-testid="clipped-tooltip-parent" className="overflow-hidden">
        <Tooltip content="Helpful hint">
          <button type="button">Hover me</button>
        </Tooltip>
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Hover me' });
    fireEvent.mouseEnter(trigger);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toBe('Helpful hint');
    const parent = container.querySelector('[data-testid="clipped-tooltip-parent"]')!;
    expect(parent.contains(tooltip)).toBe(false);
    expect(document.body.contains(tooltip)).toBe(true);
  });

  it('AuthGlassShell wraps embedded Clerk sign-in / sign-up inside a clean enterprise layout without dev-mode or Zambia banners', () => {
    stubMatchMedia({});
    const { container } = render(
      <AuthGlassShell mode="sign-in">
        <div data-testid="clerk-embed">Clerk SignIn Widget</div>
      </AuthGlassShell>,
    );

    expect(screen.getByTestId('clerk-embed')).toBeTruthy();
    expect(container.textContent).not.toContain('Zambian University Learning Platform');
    expect(container.textContent).not.toContain('🇿🇲');
    expect(liquidGlassAuthAppearance.theme).toBe('simple');
    expect(liquidGlassAuthAppearance.options.unsafe_disableDevelopmentModeWarnings).toBe(true);
    expect(liquidGlassAuthAppearance.options.logoPlacement).toBe('none');
    expect(liquidGlassAuthAppearance.options.elevation).toBe('flush');
    expect(clerkProviderAppearance.options.unsafe_disableDevelopmentModeWarnings).toBe(true);
    expect(
      fs.existsSync(path.join(process.cwd(), 'public', 'mmst-grad-group.png')),
    ).toBe(false);
  });

  it('globals.css enforces reduced-transparency & reduced-motion fallbacks and removes brittle .cl-internal-* rules', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'app', 'globals.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-transparency: reduce)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('--muted-foreground: #475569');
    expect(css).toContain('--muted-foreground: #a3a3a3');
    expect(css).not.toContain('.cl-internal-');
  });
});
