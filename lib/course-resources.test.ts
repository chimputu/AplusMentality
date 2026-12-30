import { describe, expect, it } from 'vitest';
import {
  ALLOWED_COURSE_RESOURCE_SOURCES,
  VERIFIED_SUPPLEMENTAL_RESOURCES,
  courseResourceSourceLabel,
  isAllowedCourseResourceSource,
  proposeResourcesForCourse,
  validateCourseResourceInput,
  type BookCandidateInput,
} from '@/lib/course-resources';

const SAMPLE_BOOKS: BookCandidateInput[] = [
  {
    id: 'book-cs',
    source: 'openstax',
    title: 'Introduction to Computer Science',
    authors: 'Dr. Jean-Claude Franchitti',
    subjects: 'Computer Science',
    readUrl: 'https://openstax.org/details/books/introduction-computer-science',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/Introduction_To_Computer_Science_-_WEB.pdf',
    license: 'CC BY-NC-SA 4.0',
    attribution: 'OpenStax, Rice University (2024).',
    isHidden: false,
  },
  {
    id: 'book-hidden',
    source: 'openstax',
    title: 'Hidden Computer Security Draft',
    authors: 'Hidden Author',
    subjects: 'Computer Science',
    readUrl: 'https://openstax.org/details/books/hidden-draft',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'Hidden',
    isHidden: true,
  },
  {
    id: 'book-stats',
    source: 'open_textbook_library',
    title: 'OpenIntro Statistics (4th Edition)',
    authors: 'David Diez, Mine Çetinkaya-Rundel, Christopher D. Barr',
    subjects: 'Statistics',
    readUrl: 'https://open.umn.edu/opentextbooks/textbooks/60',
    downloadPdfUrl: null,
    license: 'CC BY-SA 3.0',
    attribution: 'OpenIntro (2019).',
    isHidden: false,
  },
  {
    id: 'book-gutenberg',
    source: 'gutenberg',
    title: 'Classic Literature',
    authors: 'Unknown',
    subjects: 'Computer Science',
    readUrl: 'https://www.gutenberg.org/ebooks/1',
    downloadPdfUrl: null,
    license: 'Public Domain',
    attribution: 'Project Gutenberg',
    isHidden: false,
  },
];

describe('course-resources', () => {
  it('allows only approved legal sources', () => {
    expect(ALLOWED_COURSE_RESOURCE_SOURCES).toEqual([
      'openstax',
      'open_textbook_library',
      'libretexts',
      'doab',
      'lecturer_notes',
    ]);
    expect(isAllowedCourseResourceSource('libretexts')).toBe(true);
    expect(isAllowedCourseResourceSource('doab')).toBe(true);
    expect(isAllowedCourseResourceSource('lecturer_notes')).toBe(true);
    expect(isAllowedCourseResourceSource('pirate_site')).toBe(false);
    expect(courseResourceSourceLabel('doab')).toBe('DOAB');
    expect(courseResourceSourceLabel('lecturer_notes')).toBe("Lecturer's Notes");
  });

  it('requires verified https URLs, licence, and attribution on supplemental catalog', () => {
    expect(VERIFIED_SUPPLEMENTAL_RESOURCES.length).toBeGreaterThanOrEqual(9);
    for (const item of VERIFIED_SUPPLEMENTAL_RESOURCES) {
      expect(item.url.startsWith('https://')).toBe(true);
      if (item.downloadPdfUrl) {
        expect(item.downloadPdfUrl.startsWith('https://')).toBe(true);
      }
      expect(item.license.length).toBeGreaterThan(2);
      expect(item.attribution.length).toBeGreaterThan(5);
    }
  });

  it('validates lecturer notes require explicit permission confirmation', () => {
    const missingPerm = validateCourseResourceInput({
      source: 'lecturer_notes',
      title: 'Week 1 Lecture Notes',
      url: 'https://example.edu/notes/week1.pdf',
      license: 'All rights reserved (course use)',
      permissionConfirmed: false,
    });
    expect(missingPerm.ok).toBe(false);

    const ok = validateCourseResourceInput({
      source: 'lecturer_notes',
      title: 'Week 1 Lecture Notes',
      url: 'https://example.edu/notes/week1.pdf',
      license: 'CC BY 4.0',
      permissionConfirmed: true,
    });
    expect(ok.ok).toBe(true);
  });

  it('rejects non-http URLs and missing licence', () => {
    expect(
      validateCourseResourceInput({
        source: 'doab',
        title: 'Security Book',
        url: 'javascript:alert(1)',
        license: 'CC BY 4.0',
      }).ok,
    ).toBe(false);

    expect(
      validateCourseResourceInput({
        source: 'libretexts',
        title: 'Algebra Notes',
        url: 'https://math.libretexts.org/example',
        license: '',
      }).ok,
    ).toBe(false);
  });

  it('proposes verified cybersecurity resources for ICT441 and excludes hidden/non-approved books', () => {
    const proposals = proposeResourcesForCourse(
      {
        id: 'course-ict441',
        code: 'ICT441',
        title: 'Advanced Ethical Hacking and Cyber Security',
        category: 'Computer science',
        programme: { name: 'Bachelor of Science in IT', code: 'BSc IT' },
      },
      SAMPLE_BOOKS,
    );

    expect(proposals.length).toBeGreaterThan(0);
    expect(proposals.some((p) => p.source === 'doab')).toBe(true);
    expect(proposals.some((p) => p.source === 'libretexts')).toBe(true);
    expect(proposals.some((p) => p.title === 'Hidden Computer Security Draft')).toBe(false);
    expect(proposals.some((p) => p.title === 'Classic Literature')).toBe(false);
    expect(proposals.every((p) => p.matchReason.startsWith('Matched:'))).toBe(true);
  });

  it('returns no unrelated matches for an unrelated course', () => {
    const proposals = proposeResourcesForCourse(
      {
        id: 'course-hist',
        code: 'HIS101',
        title: 'Ancient European History',
        category: 'Humanities',
        programme: { name: 'Bachelor of Arts', code: 'BA' },
      },
      SAMPLE_BOOKS,
    );
    expect(proposals).toEqual([]);
  });
});
