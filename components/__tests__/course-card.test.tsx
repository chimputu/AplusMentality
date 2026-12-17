import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CourseCard } from '@/components/course-card';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

describe('CourseCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the unified vertical card with cover image, meta row, content, supplementary slot and pinned footer', () => {
    const { container } = render(
      <CourseCard
        code="BIO111"
        category="Natural Sciences"
        title="Bio-molecules and Cells"
        description="Cell biology, genetics, and molecular foundations."
        image="/photos/bio111.png"
        imageAlt="Bio-molecules and Cells"
        priceLabel="Free"
        href="/explore/mulungushi/courses/BIO111"
      >
        <span>3 videos</span>
      </CourseCard>,
    );

    const article = container.querySelector('article');
    expect(article?.className).toContain('flex-col');
    expect(article?.className).toContain('rounded-2xl');
    expect(article?.className).toContain('bg-white');
    expect(article?.className).toContain('border-[#E5E7EB]');
    expect(article?.className).toContain('overflow-hidden');

    const image = screen.getByRole('img', { name: 'Bio-molecules and Cells' });
    expect(image.getAttribute('src')).toBe('/photos/bio111.png');
    expect(image.className).toContain('object-cover');

    expect(screen.getByText('BIO111').className).toContain('text-[#64748B]');
    const category = screen.getByText('Natural Sciences');
    expect(category.className).toContain('rounded-full');
    expect(category.className).toContain('bg-[#DCFCE7]');
    expect(category.className).toContain('text-[#166534]');
    expect(screen.getByRole('heading', { name: 'Bio-molecules and Cells' }).className).toContain('text-[#111827]');
    expect(screen.getByText('Cell biology, genetics, and molecular foundations.').className).toContain('line-clamp-2');
    expect(screen.getByText('3 videos')).toBeTruthy();

    const priceLabel = screen.getByText('Free');
    expect(priceLabel.className).toContain('text-[#1F2937]');
    expect(priceLabel.className).not.toContain('bg-');

    const explore = screen.getByRole('link', { name: 'Explore' });
    expect(explore.getAttribute('href')).toBe('/explore/mulungushi/courses/BIO111');
    expect(explore.className).toContain('text-[#2563EB]');
  });

  it('renders overlay slots, keeps click on the card separate from the Explore link, and falls back when the image breaks', () => {
    const onCardClick = vi.fn();
    const { container } = render(
      <CourseCard
        code="CHE111"
        category={null}
        title="Introductory Chemistry"
        description={null}
        image="/broken.png"
        priceLabel="Enrolled"
        href="/student/courses/chem"
        onClick={onCardClick}
        statusBadge={<span>Published</span>}
        imageActions={<button type="button">Edit</button>}
      />,
    );

    expect(screen.getByText('Published')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByText('Enrolled')).toBeTruthy();

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    fireEvent.error(image as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Explore' }));
    expect(onCardClick).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector('article') as HTMLElement);
    expect(onCardClick).toHaveBeenCalledTimes(1);
  });
});
