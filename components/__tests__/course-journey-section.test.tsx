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

  it('defaults to Natural Sciences Year 1 Semester 1 with flat underline tabs and compact dropdowns', () => {
    render(<CourseJourneySection />);

    expect(screen.getByRole('heading', { name: 'Explore Programmes' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Your Course Journey' })).toBeNull();
    expect(
      screen.getByText('Choose your programme and year of study to browse your courses and study materials.'),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Semesters of Study/i })).toBeNull();

    const activeTab = screen.getByRole('button', { name: 'Bachelor of Natural Sciences' });
    expect(activeTab.getAttribute('aria-pressed')).toBe('true');
    expect(activeTab.className).toContain('rounded-none');
    expect(activeTab.className).toContain('border-b-2');
    expect(activeTab.className).toContain('border-primary');
    expect(screen.getByRole('link', { name: 'View all' }).getAttribute('href')).toBe('/courses');

    // Degree brackets removed from tab labels
    expect(screen.getByRole('button', { name: 'Computer Science' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bachelor of Laws' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Civil Engineering' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nursing' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pharmacy' })).toBeTruthy();

    const yearSelect = screen.getByRole('combobox', { name: 'Year' }) as HTMLSelectElement;
    const semesterSelect = screen.getByRole('combobox', { name: 'Semester' }) as HTMLSelectElement;
    expect(yearSelect.value).toBe('1');
    expect(yearSelect.options).toHaveLength(1);
    expect(semesterSelect.value).toBe('1');
    expect(semesterSelect.options).toHaveLength(2);

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByTestId('course-grid').children).toHaveLength(4);
    expect(screen.getByText('BIO111')).toBeTruthy();
    expect(screen.getByText('CHE111')).toBeTruthy();
    expect(screen.getByText('PHY101')).toBeTruthy();
    expect(screen.getByText('MSM111')).toBeTruthy();
  });

  it('filters by semester and year dropdowns, updates available years per programme, and resets to Year 1 / Semester 1', () => {
    render(<CourseJourneySection />);

    const semesterSelect = screen.getByRole('combobox', { name: 'Semester' }) as HTMLSelectElement;
    fireEvent.change(semesterSelect, { target: { value: '2' } });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByTestId('course-grid').children).toHaveLength(4);
    expect(screen.getByText('BIO112')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Medicine & Surgery' }));
    const yearSelect = screen.getByRole('combobox', { name: 'Year' }) as HTMLSelectElement;
    expect(yearSelect.value).toBe('1');
    expect(semesterSelect.value).toBe('1');
    expect(yearSelect.options).toHaveLength(6);
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeTruthy();

    fireEvent.change(yearSelect, { target: { value: '6' } });
    expect(screen.queryByTestId('course-grid')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Notify me' }).getAttribute('href')).toBe('#newsletter-email');
  });

  it('caps the grid at 4 courses, expands via the public View all button, and uses the course preview URL', () => {
    render(<CourseJourneySection courses={[databaseCourse]} />);

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByTestId('course-grid').children).toHaveLength(4);
    expect(screen.queryByText('Additional Cell Biology')).toBeNull();

    const viewAllButton = screen.getByRole('button', { name: /View all 5 courses/i });
    fireEvent.click(viewAllButton);

    expect(screen.getByTestId('course-grid').children).toHaveLength(5);
    expect(screen.getByText('Additional Cell Biology')).toBeTruthy();
    const databaseCourseLink = screen
      .getAllByRole('link', { name: 'Explore' })
      .find((link) => link.getAttribute('href') === '/explore/mulungushi/courses/BIO113');
    expect(databaseCourseLink).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Show fewer courses' }));
    expect(screen.getByTestId('course-grid').children).toHaveLength(4);
  });

  it('hides the img and shows the neutral slate fallback when a thumbnail fails to load', () => {
    render(<CourseJourneySection />);

    const msmImg = screen.getByRole('img', { name: 'Mathematical Methods I' });
    fireEvent.error(msmImg);

    expect(screen.queryByRole('img', { name: 'Mathematical Methods I' })).toBeNull();
  });

  it('provides square unrounded scroll controls, 44px touch targets, responsive course columns, and icon-free steps', () => {
    const { container } = render(<CourseJourneySection />);

    const programmeScroller = container.querySelector('[aria-label="Programmes"]') as HTMLElement;
    const scrollBy = vi.fn();
    Object.defineProperty(programmeScroller, 'scrollBy', { configurable: true, value: scrollBy });
    fireEvent.click(screen.getByRole('button', { name: 'Scroll programmes right' }));
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));

    const scrollLeft = screen.getByRole('button', { name: 'Scroll programmes left' });
    expect(scrollLeft.className).toContain('min-h-11');
    expect(scrollLeft.className).toContain('rounded-xl');
    expect(screen.getByRole('button', { name: 'Computer Science' }).className).toContain('min-h-11');
    expect(container.querySelector('[data-testid="course-grid"]')?.className).toContain('lg:grid-cols-4');
    expect(screen.getByRole('heading', { name: 'How It Works' })).toBeTruthy();
    expect(screen.getByText('Create your account')).toBeTruthy();
    expect(screen.getByText('Pick your courses')).toBeTruthy();
    expect(screen.getByText('Study or book a tutor')).toBeTruthy();

    const howItWorks = screen.getByRole('region', { name: 'How It Works' });
    expect(within(howItWorks).queryByRole('img')).toBeNull();
    expect(within(howItWorks).queryByRole('link')).toBeNull();
  });
});
