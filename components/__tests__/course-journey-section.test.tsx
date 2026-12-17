import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CourseJourneySection, type CourseJourneyCourse } from '@/components/course-journey-section';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

const databaseCourse: CourseJourneyCourse = {
  id: 'db-bio113',
  code: 'BIO113',
  title: 'Additional Cell Biology',
  description: 'A database-backed Natural Sciences course.',
  thumbnail: null,
  category: 'Natural Sciences',
  year: 1,
  yearNumber: 1,
  period: 'Semester 1',
  programmeName: 'Bachelor of Natural Sciences',
  programmeShortName: 'BSc NS',
  programmeCode: 'BSC-NS',
  href: '/explore/mulungushi/courses/BIO113',
  isFree: true,
};

describe('CourseJourneySection', () => {
  afterEach(() => {
    cleanup();
  });

  it('defaults to the Natural Sciences semester 1 courses and counts rendered modules', () => {
    render(<CourseJourneySection />);

    expect(screen.getByRole('heading', { name: 'Your Course Journey' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bachelor of Natural Sciences' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Semesters of Study (1-Year Programme)' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('4 Courses Available');
    expect(screen.getByText('BIO111')).toBeTruthy();
    expect(screen.getByText('CHE111')).toBeTruthy();
    expect(screen.getByText('PHY101')).toBeTruthy();
    expect(screen.getByText('MSM111')).toBeTruthy();
    expect(screen.getByText('Select Semester 2 on the slider above to view second semester modules.')).toBeTruthy();
  });

  it('switches programme structure, resets to the first period, and displays empty upcoming states', () => {
    render(<CourseJourneySection />);

    fireEvent.click(screen.getByRole('button', { name: 'Semester 2' }));
    expect(screen.getByRole('status').textContent).toContain('Year 1, Semester 2');
    expect(screen.getByRole('status').textContent).toContain('4 Courses Available');
    expect(screen.getByText('BIO112')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Medicine & Surgery (MBChB)' }));
    expect(screen.getByRole('heading', { name: 'Years of Study' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Year 1' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Year 6' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Year 6' }));
    expect(screen.getByRole('status').textContent).toContain('Year 6 modules (0 Courses Available)');
    expect(screen.getByRole('link', { name: 'Notify me' }).getAttribute('href')).toBe('#newsletter-email');
  });

  it('merges database modules with the legacy Natural Sciences fallback and uses the course preview URL', () => {
    render(<CourseJourneySection courses={[databaseCourse]} />);

    expect(screen.getByRole('status').textContent).toContain('5 Courses Available');
    expect(screen.getByText('Additional Cell Biology')).toBeTruthy();
    const databaseCourseLink = screen
      .getAllByRole('link', { name: 'Explore' })
      .find((link) => link.getAttribute('href') === '/explore/mulungushi/courses/BIO113');
    expect(databaseCourseLink).toBeTruthy();
  });

  it('provides large touch targets, responsive course columns, programme scroll controls, and icon-free steps', () => {
    const { container } = render(<CourseJourneySection />);

    const programmeScroller = container.querySelector('[aria-label="Programmes"]') as HTMLElement;
    const scrollBy = vi.fn();
    Object.defineProperty(programmeScroller, 'scrollBy', { configurable: true, value: scrollBy });
    fireEvent.click(screen.getByRole('button', { name: 'Scroll programmes right' }));
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));

    expect(screen.getByRole('button', { name: 'Scroll programmes left' }).className).toContain('min-h-11');
    expect(screen.getByRole('button', { name: 'Computer Science (BSc)' }).className).toContain('min-h-11');
    expect(container.querySelector('[data-testid="course-grid"]')?.className).toContain('lg:grid-cols-3');
    expect(screen.getByRole('heading', { name: 'How It Works' })).toBeTruthy();
    expect(screen.getByText('Create your account')).toBeTruthy();
    expect(screen.getByText('Pick your courses')).toBeTruthy();
    expect(screen.getByText('Study or book a tutor')).toBeTruthy();

    const howItWorks = screen.getByRole('region', { name: 'How It Works' });
    expect(within(howItWorks).queryByRole('img')).toBeNull();
    expect(within(howItWorks).queryByRole('link')).toBeNull();
  });
});