// lib/open-textbooks.ts
// Curated, verified free university textbooks from OpenStax and the Open Textbook Library.
// Every URL and licence below was verified directly against the publisher's site.
// We link only to official publisher pages/PDFs — never copy, re-host, or scrape books.

export type OpenTextbookSource = 'openstax' | 'open_textbook_library';

export const OPEN_TEXTBOOK_SOURCES: ReadonlyArray<{
  value: OpenTextbookSource;
  label: string;
}> = [
  { value: 'openstax', label: 'OpenStax' },
  { value: 'open_textbook_library', label: 'Open Textbook Library' },
];

export const TEXTBOOK_SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Statistics',
] as const;

export interface CuratedOpenTextbook {
  source: OpenTextbookSource;
  sourceId: string;
  title: string;
  authors: string;
  subject: string;
  publishYear: number | null;
  description: string;
  license: string;
  attribution: string;
  readUrl: string;
  downloadPdfUrl: string | null;
}

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sourceDisplayLabel(source: string): string {
  if (source === 'openstax') return 'OpenStax';
  if (source === 'open_textbook_library') return 'Open Textbook Library';
  if (source === 'gutenberg') return 'Project Gutenberg';
  if (source === 'openlibrary') return 'Open Library';
  return source;
}

export const CURATED_OPEN_TEXTBOOKS: ReadonlyArray<CuratedOpenTextbook> = [
  {
    source: 'openstax',
    sourceId: 'introduction-computer-science',
    title: 'Introduction to Computer Science',
    authors: 'Dr. Jean-Claude Franchitti',
    subject: 'Computer Science',
    publishYear: 2024,
    description:
      'Foundations of problem solving, algorithms, data structures, computer systems organization, software development, and responsible computing.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2024). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/introduction-computer-science',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/Introduction_To_Computer_Science_-_WEB.pdf',
  },
  {
    source: 'openstax',
    sourceId: 'introduction-python-programming',
    title: 'Introduction to Python Programming',
    authors: 'Udayan Das, Aubrey Lawson, Chris Mayfield, Narges Norouzi',
    subject: 'Computer Science',
    publishYear: 2024,
    description:
      'Introductory university programming textbook covering variables, control flow, functions, strings, lists, dictionaries, files, and object-oriented programming in Python.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2024). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/introduction-python-programming',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/Introduction_to_Python_Programming-WEB.pdf',
  },
  {
    source: 'openstax',
    sourceId: 'principles-data-science',
    title: 'Principles of Data Science',
    authors: 'Dr. Shaun V. Ault, Dr. Soohyun Nam Liao, Larry Musolino',
    subject: 'Statistics',
    publishYear: 2025,
    description:
      'Data science fundamentals including data exploration, probability, statistical inference, regression, and practical Python-based analysis.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2025). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/principles-data-science',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/Principles-of-Data-Science-WEB.pdf',
  },
  {
    source: 'openstax',
    sourceId: 'calculus-volume-1',
    title: 'Calculus Volume 1',
    authors: 'Gilbert Strang, Edwin "Jed" Herman',
    subject: 'Mathematics',
    publishYear: 2016,
    description:
      'Functions and graphs, limits, derivatives, applications of derivatives, integration, and applications of integration for science and engineering students.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2016). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/calculus-volume-1',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/calculus-volume-1_-_WEB.pdf',
  },
  {
    source: 'openstax',
    sourceId: 'precalculus-2e',
    title: 'Precalculus 2e',
    authors: 'Jay Abramson',
    subject: 'Mathematics',
    publishYear: 2021,
    description:
      'Functions, polynomials, exponentials, logarithms, trigonometry, and analytic geometry preparing students for university calculus.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2021). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/precalculus-2e',
    downloadPdfUrl: null,
  },
  {
    source: 'openstax',
    sourceId: 'introductory-statistics-2e',
    title: 'Introductory Statistics 2e',
    authors: 'Barbara Illowsky, Susan Dean',
    subject: 'Statistics',
    publishYear: 2023,
    description:
      'One-semester applied statistics covering descriptive statistics, probability, distributions, confidence intervals, hypothesis testing, and regression.',
    license: 'CC BY-NC-SA 4.0',
    attribution:
      'OpenStax, Rice University (2023). Access for free at openstax.org.',
    readUrl: 'https://openstax.org/details/books/introductory-statistics-2e',
    downloadPdfUrl:
      'https://assets.openstax.org/oscms-prodcms/media/documents/introductory-statistics-2e_-_WEB.pdf',
  },
  {
    source: 'open_textbook_library',
    sourceId: 'an-open-guide-to-data-structures-and-algorithms',
    title: 'An Open Guide to Data Structures and Algorithms',
    authors: 'Paul W. Bible, Lucas Moser, Mia M. Scarlato',
    subject: 'Computer Science',
    publishYear: 2023,
    description:
      'Undergraduate introduction to Big-O complexity, recursion, sorting, searching, linked lists, stacks, queues, hash tables, trees, dynamic programming, and graphs.',
    license: 'CC BY 4.0',
    attribution:
      'PALNI (2023), via Open Textbook Library (University of Minnesota).',
    readUrl:
      'https://open.umn.edu/opentextbooks/textbooks/an-open-guide-to-data-structures-and-algorithms',
    downloadPdfUrl: null,
  },
  {
    source: 'open_textbook_library',
    sourceId: 'discrete-mathematics-for-information-technology-first-canadian-edition',
    title: 'Discrete Mathematics for Information Technology (1st Canadian Edition)',
    authors: 'Simon Crothers',
    subject: 'Mathematics',
    publishYear: 2026,
    description:
      'Applied discrete math covering number systems, logic and proofs, relations, recurrence relations, Boolean algebra, trees, automata, and graphs for IT students.',
    license: 'CC BY-NC-SA',
    attribution:
      'Kwantlen Polytechnic University (2026), via Open Textbook Library (University of Minnesota).',
    readUrl:
      'https://open.umn.edu/opentextbooks/textbooks/discrete-mathematics-for-information-technology-first-canadian-edition',
    downloadPdfUrl: null,
  },
  {
    source: 'open_textbook_library',
    sourceId: '213',
    title: 'A First Course in Linear Algebra (10th Edition)',
    authors: 'Ken Kuttler',
    subject: 'Mathematics',
    publishYear: 2023,
    description:
      'Systems of equations, matrices, determinants, vectors in R^n, linear transformations, eigenvalues, orthogonality, and abstract vector spaces.',
    license: 'CC BY 4.0',
    attribution:
      'Lyryx / Brigham Young University (2023), via Open Textbook Library (University of Minnesota).',
    readUrl: 'https://open.umn.edu/opentextbooks/textbooks/213',
    downloadPdfUrl: null,
  },
  {
    source: 'open_textbook_library',
    sourceId: '60',
    title: 'OpenIntro Statistics (4th Edition)',
    authors: 'David M. Diez, Christopher D. Barr, Mine Çetinkaya-Rundel',
    subject: 'Statistics',
    publishYear: 2019,
    description:
      'Comprehensive first course in statistics from data collection and probability to inference, hypothesis testing, and linear/logistic regression.',
    license: 'CC BY-SA',
    attribution:
      'OpenIntro (2019), via Open Textbook Library (University of Minnesota).',
    readUrl: 'https://open.umn.edu/opentextbooks/textbooks/60',
    downloadPdfUrl: null,
  },
];
