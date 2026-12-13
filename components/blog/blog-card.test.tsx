import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BlogCard, type BlogCardPost } from './blog-card';

const basePost: BlogCardPost = {
  slug: 'helsb-award-lists-2026',
  title: 'HELSB Award Lists Published',
  summary: 'How to check your name on the 2026/2027 award lists.',
  category: 'HELSB',
  imageUrl: null,
  sourceName: 'HELSB — News',
  sourceUrl: 'https://helsb.gov.zm/news',
  publishedAt: '2026-12-10T09:00:00.000Z',
};

describe('BlogCard', () => {
  afterEach(() => cleanup());

  it('renders the category gradient fallback and meta when there is no cover image', () => {
    const { container } = render(<BlogCard post={basePost} />);

    expect(screen.getByText('HELSB')).toBeTruthy();
    expect(screen.getByText('HELSB Award Lists Published')).toBeTruthy();
    expect(screen.getByText(/Dec 10, 2026 · HELSB — News/)).toBeTruthy();
    expect(container.querySelector('.from-emerald-600')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Read more/ }).getAttribute('href')).toBe('/blog/helsb-award-lists-2026');
    expect(screen.getByRole('link', { name: /Source/ }).getAttribute('href')).toBe('https://helsb.gov.zm/news');
  });

  it('renders the cover image when imageUrl exists and has not errored', () => {
    render(<BlogCard post={{ ...basePost, imageUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200' }} />);

    const img = screen.getByAltText('HELSB Award Lists Published');
    expect(img.getAttribute('src')).toContain('photo-1554224155-6726b3ff858f');
  });

  it('falls back to the gradient when the cover image fails to load', () => {
    const { container } = render(
      <BlogCard post={{ ...basePost, imageUrl: 'https://example.com/broken.jpg' }} />,
    );

    fireEvent.error(screen.getByAltText('HELSB Award Lists Published'));

    expect(screen.queryByAltText('HELSB Award Lists Published')).toBeNull();
    expect(container.querySelector('.from-emerald-600')).toBeTruthy();
  });

  it('uses the blue-indigo gradient for platform updates and slate for HEA', () => {
    const { container, rerender } = render(<BlogCard post={{ ...basePost, category: 'PLATFORM_UPDATES' }} />);
    expect(container.querySelector('.from-blue-600')).toBeTruthy();
    expect(screen.getByText('Platform Updates')).toBeTruthy();

    rerender(<BlogCard post={{ ...basePost, category: 'HEA' }} />);
    expect(container.querySelector('.from-slate-700')).toBeTruthy();
    expect(screen.getByText('HEA')).toBeTruthy();
  });
});
