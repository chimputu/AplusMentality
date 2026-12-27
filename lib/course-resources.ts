// lib/course-resources.ts
// Legal open course resources & proposal matcher.
// Allowed sources:
//   - OpenStax
//   - Open Textbook Library
//   - LibreTexts
//   - Directory of Open Access Books (DOAB)
//   - Lecturers' own notes (requires explicit permission confirmation)
//
// All proposed matches remain PROPOSED until an admin or the course lecturer approves them.

import { isSafeHttpUrl } from '@/lib/open-textbooks';

export type CourseResourceSource =
  | 'openstax'
  | 'open_textbook_library'
  | 'libretexts'
  | 'doab'
  | 'lecturer_notes';

export const ALLOWED_COURSE_RESOURCE_SOURCES: ReadonlyArray<CourseResourceSource> = [
  'openstax',
  'open_textbook_library',
  'libretexts',
  'doab',
  'lecturer_notes',
];

export const COURSE_RESOURCE_SOURCE_OPTIONS: ReadonlyArray<{
  value: CourseResourceSource;
  label: string;
  description: string;
}> = [
  {
    value: 'openstax',
    label: 'OpenStax',
    description: 'Peer-reviewed open textbooks from Rice University.',
  },
  {
    value: 'open_textbook_library',
    label: 'Open Textbook Library',
    description: 'Curated open university textbooks via University of Minnesota.',
  },
  {
    value: 'libretexts',
    label: 'LibreTexts',
    description: 'Open-access educational libraries and bookshelves.',
  },
  {
    value: 'doab',
    label: 'DOAB',
    description: 'Directory of Open Access Books (peer-reviewed open monographs).',
  },
  {
    value: 'lecturer_notes',
    label: "Lecturer's Own Notes",
    description: 'Original notes the lecturer has permission to share with students.',
  },
];

export function isAllowedCourseResourceSource(
  value: unknown,
): value is CourseResourceSource {
  return (
    typeof value === 'string' &&
    (ALLOWED_COURSE_RESOURCE_SOURCES as readonly string[]).includes(value)
  );
}

export function courseResourceSourceLabel(source: string): string {
  switch (source) {
    case 'openstax':
      return 'OpenStax';
    case 'open_textbook_library':
      return 'Open Textbook Library';
    case 'libretexts':
      return 'LibreTexts';
    case 'doab':
      return 'DOAB';
    case 'lecturer_notes':
      return "Lecturer's Notes";
    default:
      return source;
  }
}

export interface VerifiedSupplementalResource {
  source: Exclude<CourseResourceSource, 'lecturer_notes'>;
  title: string;
  authors: string;
  subjects: string[];
  keywords: string[];
  url: string;
  downloadPdfUrl: string | null;
  license: string;
  attribution: string;
  notes?: string;
}

// Verified directly against official publisher/repository pages.
// Never copy, re-host, or scrape — link only to official URLs.
export const VERIFIED_SUPPLEMENTAL_RESOURCES: ReadonlyArray<VerifiedSupplementalResource> = [
  {
    source: 'libretexts',
    title: '1.1.2 Information Security vs Network Security',
    authors: 'Patrick McClanahan',
    subjects: ['Computer Science', 'Cyber Security', 'Information Security'],
    keywords: ['security', 'cyber', 'network', 'information', 'ethical', 'hacking', 'ict'],
    url: 'https://eng.libretexts.org/Courses/Delta_College/Information_Security/01%3A_Information_Security_Defined/1.1_Information_Security/1.1.2_Information_Security_vs_Network_Security',
    downloadPdfUrl: null,
    license: 'CC BY-SA',
    attribution: 'Patrick McClanahan, via LibreTexts Engineering Library.',
  },
  {
    source: 'libretexts',
    title: '8: Network Security (Computer Networks - A Systems Approach)',
    authors: 'Larry Peterson, Bruce Davie',
    subjects: ['Computer Science', 'Networking', 'Cyber Security'],
    keywords: ['network', 'security', 'cyber', 'encryption', 'cryptography', 'systems', 'ict'],
    url: 'https://eng.libretexts.org/Bookshelves/Computer_Science/Networks/Computer_Networks_-_A_Systems_Approach_(Peterson_and_Davie)/08%3A_Network_Security',
    downloadPdfUrl: null,
    license: 'CC BY',
    attribution: 'Larry Peterson & Bruce Davie, via LibreTexts Engineering Library.',
  },
  {
    source: 'libretexts',
    title: 'A First Course in Linear Algebra (Kuttler)',
    authors: 'Ken Kuttler',
    subjects: ['Mathematics', 'Linear Algebra'],
    keywords: ['linear', 'algebra', 'matrix', 'matrices', 'vector', 'math', 'mathematics'],
    url: 'https://math.libretexts.org/Bookshelves/Linear_Algebra/A_First_Course_in_Linear_Algebra_(Kuttler)',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'Ken Kuttler / Lyryx, via LibreTexts Mathematics Library.',
  },
  {
    source: 'libretexts',
    title: '5: Linear Algebra and Computing (Understanding Linear Algebra)',
    authors: 'David Austin',
    subjects: ['Mathematics', 'Computer Science', 'Linear Algebra'],
    keywords: ['linear', 'algebra', 'computing', 'python', 'data', 'matrix', 'math'],
    url: 'https://math.libretexts.org/Bookshelves/Linear_Algebra/Understanding_Linear_Algebra_(Austin)/05%3A_Linear_algebra_and_computing',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'David Austin, via LibreTexts Mathematics Library.',
  },
  {
    source: 'doab',
    title: 'Computer Security Threats',
    authors: 'Ciza Thomas, Paula Fraga-Lamas, Tiago M. Fernández-Caramés (eds.)',
    subjects: ['Computer Science', 'Cyber Security', 'Information Security'],
    keywords: ['security', 'threats', 'cyber', 'ethical', 'hacking', 'malware', 'ict', 'computer'],
    url: 'https://directory.doabooks.org/handle/20.500.12854/178871',
    downloadPdfUrl: 'https://library.oapen.org/bitstream/20.500.12657/115033/1/9781838802400.pdf',
    license: 'CC BY 3.0',
    attribution: 'IntechOpen (2020), via Directory of Open Access Books (DOAB).',
  },
  {
    source: 'doab',
    title: 'Cyber Security (CNCERT 2018 Proceedings)',
    authors: 'Xiaofeng Wang et al. (eds.)',
    subjects: ['Computer Science', 'Cyber Security'],
    keywords: ['cyber', 'security', 'network', 'defence', 'hacking', 'ict'],
    url: 'https://directory.doabooks.org/handle/20.500.12854/28236',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'Springer Nature (2019), via Directory of Open Access Books (DOAB).',
  },
  {
    source: 'doab',
    title: 'Challenges in Cybersecurity and Privacy',
    authors: 'River Publishers',
    subjects: ['Computer Science', 'Cyber Security', 'Privacy'],
    keywords: ['cybersecurity', 'cyber', 'security', 'privacy', 'ethical', 'hacking', 'ict'],
    url: 'https://directory.doabooks.org/handle/20.500.12854/94279',
    downloadPdfUrl: null,
    license: 'CC BY-NC 4.0',
    attribution: 'Taylor & Francis / River Publishers (2019), via Directory of Open Access Books (DOAB).',
  },
  {
    source: 'doab',
    title: 'Cyber Security and Critical Infrastructures',
    authors: 'MDPI',
    subjects: ['Computer Science', 'Cyber Security', 'Engineering'],
    keywords: ['cyber', 'security', 'infrastructure', 'network', 'systems', 'ict'],
    url: 'https://directory.doabooks.org/handle/20.500.12854/97421',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'MDPI (2022), via Directory of Open Access Books (DOAB).',
  },
  {
    source: 'doab',
    title: 'Silicon Valley Cybersecurity Conference (SVCC 2022)',
    authors: 'Springer Nature',
    subjects: ['Computer Science', 'Cyber Security'],
    keywords: ['cybersecurity', 'cyber', 'security', 'conference', 'ethical', 'hacking', 'ict'],
    url: 'https://directory.doabooks.org/handle/20.500.12854/97701',
    downloadPdfUrl: null,
    license: 'CC BY 4.0',
    attribution: 'Springer Nature (2022), via Directory of Open Access Books (DOAB).',
  },
];

export interface CourseMatchInput {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  category?: string | null;
  programme?: { name: string; code?: string | null } | null;
}

export interface BookCandidateInput {
  id: string;
  source: string;
  title: string;
  authors: string;
  subjects?: string | null;
  readUrl?: string | null;
  downloadPdfUrl?: string | null;
  license?: string | null;
  attribution?: string | null;
  isHidden?: boolean;
}

export interface ProposedCourseResource {
  courseId: string;
  bookId: string | null;
  source: Exclude<CourseResourceSource, 'lecturer_notes'>;
  title: string;
  authors: string | null;
  url: string;
  downloadPdfUrl: string | null;
  license: string;
  attribution: string | null;
  matchReason: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'into',
  'your',
  'that',
  'this',
  'course',
  'introduction',
  'intro',
  'advanced',
  'principles',
  'fundamentals',
  'basics',
  'part',
  'vol',
  'volume',
  'edition',
  'first',
  'second',
  'third',
  'open',
  'guide',
  'bsc',
  'dip',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function buildCourseTokens(course: CourseMatchInput): {
  tokens: Set<string>;
  rawLower: string;
} {
  const parts = [
    course.code,
    course.title,
    course.category ?? '',
    course.description ?? '',
    course.programme?.name ?? '',
    course.programme?.code ?? '',
  ];
  const rawLower = parts.join(' ').toLowerCase();
  const tokens = new Set(tokenize(rawLower));

  // Add helpful discipline synonyms derived directly from course metadata.
  if (rawLower.includes('cyber') || rawLower.includes('hacking') || rawLower.includes('security')) {
    tokens.add('security');
    tokens.add('cyber');
    tokens.add('computer');
  }
  if (rawLower.includes('ict') || rawLower.includes('computer science') || rawLower.includes('information technology')) {
    tokens.add('computer');
    tokens.add('science');
  }
  if (rawLower.includes('math') || rawLower.includes('calculus') || rawLower.includes('algebra')) {
    tokens.add('mathematics');
    tokens.add('math');
  }
  if (rawLower.includes('stat') || rawLower.includes('data science') || rawLower.includes('probability')) {
    tokens.add('statistics');
    tokens.add('data');
  }

  return { tokens, rawLower };
}

function scoreOverlap(
  courseTokens: Set<string>,
  candidateTokens: Set<string>,
): string[] {
  const matched: string[] = [];
  for (const token of courseTokens) {
    if (candidateTokens.has(token)) {
      matched.push(token);
    }
  }
  return matched;
}

/**
 * Proposes legal open resources for a single course by matching course metadata
 * against verified LibreTexts/DOAB entries and seeded OpenStax/OTL books.
 * Never returns hidden books or unverified URLs. Always returns proposals sorted
 * by match relevance; callers persist them with status = 'PROPOSED'.
 */
export function proposeResourcesForCourse(
  course: CourseMatchInput,
  books: ReadonlyArray<BookCandidateInput>,
  options?: { limit?: number },
): ProposedCourseResource[] {
  const limit = options?.limit ?? 8;
  const { tokens: courseTokens } = buildCourseTokens(course);
  const results: ProposedCourseResource[] = [];
  const seenUrls = new Set<string>();

  // 1. Match verified LibreTexts & DOAB supplemental resources
  for (const item of VERIFIED_SUPPLEMENTAL_RESOURCES) {
    if (!isSafeHttpUrl(item.url)) continue;
    const candidateTokens = new Set([
      ...tokenize(item.title),
      ...tokenize(item.subjects.join(' ')),
      ...item.keywords.map((k) => k.toLowerCase()),
    ]);
    const matched = scoreOverlap(courseTokens, candidateTokens);
    if (matched.length === 0) continue;

    // Require stronger signal (2+ matches) unless a highly specific keyword matched
    const strongKeyword = matched.some((m) =>
      ['security', 'cyber', 'cybersecurity', 'hacking', 'algebra', 'calculus', 'statistics', 'python'].includes(m),
    );
    if (matched.length < 2 && !strongKeyword) continue;

    const score = matched.length * 10 + (item.downloadPdfUrl ? 3 : 0) + (strongKeyword ? 8 : 0);
    if (!seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      results.push({
        courseId: course.id,
        bookId: null,
        source: item.source,
        title: item.title,
        authors: item.authors,
        url: item.url,
        downloadPdfUrl: item.downloadPdfUrl && isSafeHttpUrl(item.downloadPdfUrl) ? item.downloadPdfUrl : null,
        license: item.license,
        attribution: item.attribution,
        matchReason: `Matched: ${matched.slice(0, 4).join(', ')}`,
        score,
      });
    }
  }

  // 2. Match seeded OpenStax & Open Textbook Library books from DB
  for (const book of books) {
    if (book.isHidden) continue;
    if (book.source !== 'openstax' && book.source !== 'open_textbook_library') continue;
    if (!isSafeHttpUrl(book.readUrl)) continue;
    const url = book.readUrl!.trim();
    if (seenUrls.has(url)) continue;

    const candidateTokens = new Set([
      ...tokenize(book.title),
      ...tokenize(book.subjects ?? ''),
    ]);
    const matched = scoreOverlap(courseTokens, candidateTokens);
    if (matched.length === 0) continue;

    const strongKeyword = matched.some((m) =>
      ['computer', 'python', 'algorithms', 'data', 'statistics', 'calculus', 'algebra', 'discrete', 'mathematics'].includes(m),
    );
    if (matched.length < 2 && !strongKeyword) continue;

    const score = matched.length * 10 + (book.downloadPdfUrl ? 3 : 0) + (strongKeyword ? 5 : 0);
    seenUrls.add(url);
    results.push({
      courseId: course.id,
      bookId: book.id,
      source: book.source,
      title: book.title,
      authors: book.authors,
      url,
      downloadPdfUrl:
        book.downloadPdfUrl && isSafeHttpUrl(book.downloadPdfUrl)
          ? book.downloadPdfUrl
          : null,
      license: book.license ?? 'Open licence (verify on publisher page)',
      attribution: book.attribution ?? `${book.authors}, via ${courseResourceSourceLabel(book.source)}.`,
      matchReason: `Matched: ${matched.slice(0, 4).join(', ')}`,
      score,
    });
  }

  return results
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export function validateCourseResourceInput(input: {
  source?: unknown;
  title?: unknown;
  url?: unknown;
  downloadPdfUrl?: unknown;
  license?: unknown;
  permissionConfirmed?: unknown;
}): { ok: true } | { ok: false; error: string } {
  if (!isAllowedCourseResourceSource(input.source)) {
    return {
      ok: false,
      error:
        'Invalid source. Allowed sources: OpenStax, Open Textbook Library, LibreTexts, DOAB, or lecturer notes.',
    };
  }
  if (typeof input.title !== 'string' || input.title.trim().length < 2) {
    return { ok: false, error: 'Title is required (at least 2 characters).' };
  }
  if (typeof input.url !== 'string' || !isSafeHttpUrl(input.url)) {
    return { ok: false, error: 'A valid http(s) URL is required.' };
  }
  if (
    input.downloadPdfUrl !== undefined &&
    input.downloadPdfUrl !== null &&
    input.downloadPdfUrl !== '' &&
    !isSafeHttpUrl(String(input.downloadPdfUrl))
  ) {
    return { ok: false, error: 'Download PDF URL must be a valid http(s) URL.' };
  }
  if (typeof input.license !== 'string' || input.license.trim().length < 2) {
    return { ok: false, error: 'Licence information is required.' };
  }
  if (input.source === 'lecturer_notes' && input.permissionConfirmed !== true) {
    return {
      ok: false,
      error:
        'Permission confirmation is required before sharing lecturer notes.',
    };
  }
  return { ok: true };
}
