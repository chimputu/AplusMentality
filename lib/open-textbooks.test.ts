import { describe, expect, it } from 'vitest';
import {
  CURATED_OPEN_TEXTBOOKS,
  isSafeHttpUrl,
  sourceDisplayLabel,
} from './open-textbooks';

describe('curated open textbooks', () => {
  it('contains verified OpenStax and Open Textbook Library books with required metadata', () => {
    expect(CURATED_OPEN_TEXTBOOKS.length).toBeGreaterThanOrEqual(8);
    const subjects = new Set(CURATED_OPEN_TEXTBOOKS.map((b) => b.subject));
    expect(subjects.has('Computer Science')).toBe(true);
    expect(subjects.has('Mathematics')).toBe(true);
    expect(subjects.has('Statistics')).toBe(true);

    const sources = new Set(CURATED_OPEN_TEXTBOOKS.map((b) => b.source));
    expect(sources.has('openstax')).toBe(true);
    expect(sources.has('open_textbook_library')).toBe(true);

    for (const book of CURATED_OPEN_TEXTBOOKS) {
      expect(book.title.trim().length).toBeGreaterThan(0);
      expect(book.authors.trim().length).toBeGreaterThan(0);
      expect(book.license.trim().length).toBeGreaterThan(0);
      expect(book.attribution.trim().length).toBeGreaterThan(0);
      expect(isSafeHttpUrl(book.readUrl)).toBe(true);
      if (book.downloadPdfUrl !== null) {
        expect(isSafeHttpUrl(book.downloadPdfUrl)).toBe(true);
      }
    }
  });

  it('has unique (source, sourceId) keys', () => {
    const keys = CURATED_OPEN_TEXTBOOKS.map((b) => `${b.source}:${b.sourceId}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('validates safe HTTP(S) URLs and rejects javascript:/data:', () => {
    expect(isSafeHttpUrl('https://openstax.org/details/books/calculus-volume-1')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
    expect(isSafeHttpUrl(null)).toBe(false);
  });

  it('formats source display labels', () => {
    expect(sourceDisplayLabel('openstax')).toBe('OpenStax');
    expect(sourceDisplayLabel('open_textbook_library')).toBe('Open Textbook Library');
    expect(sourceDisplayLabel('gutenberg')).toBe('Project Gutenberg');
    expect(sourceDisplayLabel('openlibrary')).toBe('Open Library');
  });
});
