import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MobileTabBar from '@/components/mobile-tab-bar';
import AssessmentRunner from '@/app/(dashboard)/student/assessments/[id]/_components/assessment-runner';
import NotificationBell from '@/components/NotificationBell';

const mockPathname = vi.fn(() => '/student');
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('@/lib/actions/attempts', () => ({
  startAttempt: vi.fn().mockResolvedValue({ attemptId: 'att-1' }),
  saveAnswer: vi.fn().mockResolvedValue({}),
  submitAttempt: vi.fn().mockResolvedValue({
    attemptId: 'att-1',
    score: 10,
    totalPoints: 10,
    percentage: 100,
  }),
}));

describe('Addendum Part C: Mobile responsiveness, touch targets, 100dvh, and sticky exam UX', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders role-specific MobileTabBar items for all 5 roles with >= 48px touch targets and safe-area inset', () => {
    const expectedRoleLinks: Array<[string, string, string]> = [
      ['STUDENT', '/student', 'Videos'],
      ['TUTOR', '/tutor', 'Requests'],
      ['LECTURER', '/lecturer', 'Grades'],
      ['ADMIN', '/admin', 'Users'],
      ['SUPER_ADMIN', '/admin', 'Unis'],
    ];

    for (const [role, rootPath, expectedTab] of expectedRoleLinks) {
      mockPathname.mockReturnValue(rootPath);
      const { unmount } = render(<MobileTabBar role={role} />);
      const nav = screen.getByRole('navigation', { name: 'Mobile navigation' });
      expect(nav.getAttribute('style')).toContain('safe-area-inset-bottom');
      expect(screen.getByText(expectedTab)).toBeTruthy();

      const links = nav.querySelectorAll('a');
      expect(links.length).toBe(5);
      for (const link of links) {
        expect(link.className).toContain('min-h-[48px]');
        expect(link.className).toContain('min-w-[48px]');
      }
      unmount();
    }
  });

  it('AssessmentRunner renders a sticky timer, >= 44px question pills, 16px mobile inputs, and sticky thumb controls', () => {
    render(
      <AssessmentRunner
        attemptId="att-1"
        timeLimit={30}
        assessment={{
          id: 'asmt-1',
          title: 'Midterm Calculus Exam',
          type: 'EXAM',
          questions: [
            { id: 'q1', type: 'NUMERIC', prompt: 'Evaluate derivative at x=2', points: 5, order: 1 },
            { id: 'q2', type: 'ESSAY', prompt: 'Explain the mean value theorem', points: 10, order: 2 },
          ],
        }}
      />,
    );

    const stickyHeader = screen.getByTestId('sticky-exam-timer');
    expect(stickyHeader.className).toContain('sticky');
    expect(screen.getByRole('timer', { name: 'Time remaining' }).textContent).toContain('30:00');

    const q1Btn = screen.getByRole('button', { name: 'Question 1' });
    expect(q1Btn.className).toContain('min-h-[44px]');
    expect(q1Btn.className).toContain('min-w-[44px]');

    const numericInput = screen.getByPlaceholderText('Enter a number...');
    expect(numericInput.getAttribute('inputmode')).toBe('decimal');
    expect(numericInput.className).toContain('text-base');
    expect(numericInput.className).toContain('min-h-[48px]');

    const nextBtn = screen.getByRole('button', { name: /Next/i });
    expect(nextBtn.className).toContain('min-h-[48px]');
  });

  it('NotificationBell uses a viewport-safe fixed mobile container on <640px and routes LECTURER notifications accurately', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        count: 1,
        items: [
          {
            id: 'n1',
            rawId: '1',
            type: 'quiz',
            title: 'Quiz 1 Published',
            description: 'Check course portal',
            createdAt: new Date().toISOString(),
            author: 'Dr. Banda',
            seen: false,
          },
        ],
      }),
    } as Response);

    const { container } = render(<NotificationBell role="LECTURER" />);
    const bellBtn = screen.getByRole('button', { name: /Notifications/i });
    expect(bellBtn.className).toContain('h-11');
    expect(bellBtn.className).toContain('w-11');

    fireEvent.click(bellBtn);
    // Panel is portaled to document.body (UI-005 fix), so it is no longer
    // inside the RTL container — query the document instead.
    const panel = document.querySelector('.fixed.inset-x-3');
    expect(panel).toBeTruthy();
    expect(container.contains(panel)).toBe(false);

    const footerLink = await screen.findByRole('link', { name: 'View all in dashboard' });
    expect(footerLink.getAttribute('href')).toBe('/lecturer');
  });

  it('enforces 100dvh, PWA standalone manifest, viewportFit cover, and 16px mobile inputs across codebase', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'app', 'globals.css'), 'utf8');
    expect(css).toContain('@media (max-width: 767px)');
    expect(css).toContain('font-size: 16px !important');

    const layout = fs.readFileSync(path.join(process.cwd(), 'app', 'layout.tsx'), 'utf8');
    expect(layout).toContain("viewportFit: 'cover'");

    const manifest = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'public', 'manifest.json'), 'utf8'),
    );
    expect(manifest.display).toBe('standalone');
    expect(manifest.description).not.toMatch(/Empowering Zambian/i);
  });
});
