// lib/landing-course-catalog.ts
// Editable subject tabs & course list for the public landing page.
// Admins can update this file (or wire it to a CMS/setting later) without adding
// fake Course rows to the database.
//
// Matching rule:
//   - If a course exists in Postgres (matched by title keywords), render its REAL
//     code, institution, programme, year, semester, and link.
//   - Otherwise render "Coming soon" with a "Request this course" button,
//     displaying only publicly verified Zambian university course codes and
//     names — never invent years, semesters, or resource counts.

export interface SubjectCourseItem {
  title: string;
  matchKeywords: string[];
  photo: string;
  photoAlt: string;
  institutionName?: string;
  suggestedCode?: string;
}

export interface SubjectTabConfig {
  id: string;
  label: string;
  courses: SubjectCourseItem[];
}

export const LANDING_SUBJECT_TABS: ReadonlyArray<SubjectTabConfig> = [
  {
    id: 'natural-sciences',
    label: 'Natural Sciences',
    courses: [
      {
        title: 'Biomolecules and Cells (Biology)',
        matchKeywords: ['biology', 'bio', 'biomolecules'],
        photo: '/photos/bio111.png',
        photoAlt: 'Biology study visual representing cellular and molecular biology',
        institutionName: 'University of Zambia',
        suggestedCode: 'BIO 1401',
      },
      {
        title: 'General Chemistry',
        matchKeywords: ['chemistry', 'chem'],
        photo: '/photos/chem111.png',
        photoAlt: 'Chemistry study visual representing laboratory and reaction concepts',
        institutionName: 'Copperbelt University',
        suggestedCode: 'CH 110',
      },
      {
        title: 'Physics',
        matchKeywords: ['physics', 'phy'],
        photo: '/photos/phy101.png',
        photoAlt: 'Physics study visual representing mechanics and foundational physics',
        institutionName: 'Mulungushi University',
        suggestedCode: 'PHY101',
      },
      {
        title: 'Mathematics I',
        matchKeywords: ['mathematics', 'maths', 'calculus', 'algebra', 'mat'],
        photo: '/photos/quizzes.png',
        photoAlt: 'University mathematics study and practice visual',
        institutionName: 'Copperbelt University',
        suggestedCode: 'MA 110',
      },
      {
        title: 'Statistical Analysis of Biological Data',
        matchKeywords: ['statistics', 'statistical', 'probability', 'stat'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black university students reviewing statistical coursework on a laptop',
        institutionName: 'University of Zambia',
        suggestedCode: 'BIO 2002',
      },
      {
        title: 'Bio-Processes & Research Techniques',
        matchKeywords: ['bioprocess', 'bio-process', 'biochemistry'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black university student studying science coursework on a laptop',
        institutionName: 'Mulungushi University',
        suggestedCode: 'CHE-412',
      },
      {
        title: 'Animal Science & Livestock Production',
        matchKeywords: ['animal science', 'livestock', 'agriculture', 'dairy'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black female university student holding study materials near campus trees',
        institutionName: 'Palabana University',
      },
      {
        title: 'General Biology',
        matchKeywords: ['general biology'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black university students collaborating over biology textbooks',
        institutionName: 'Kwame Nkrumah University',
        suggestedCode: 'BIO 330',
      },
    ],
  },
  {
    id: 'computer-science',
    label: 'Computer Science',
    courses: [
      {
        title: 'Introduction to Programming',
        matchKeywords: ['programming', 'python', 'java', 'coding'],
        photo: '/photos/hero-student-library.jpg',
        photoAlt: 'Black male student coding on a laptop beside a library window',
        institutionName: 'Copperbelt University',
        suggestedCode: 'CS 150',
      },
      {
        title: 'Introduction to Computing',
        matchKeywords: ['computing', 'computer science', 'fundamentals'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black university student studying computing concepts on a laptop',
        institutionName: 'Copperbelt University',
        suggestedCode: 'CS 110',
      },
      {
        title: 'Databases',
        matchKeywords: ['database', 'sql', 'dbms'],
        photo: '/photos/databases.png',
        photoAlt: 'Database systems study visual',
        institutionName: 'Mukuba University',
        suggestedCode: 'CS 310',
      },
      {
        title: 'Data Structures and Algorithms',
        matchKeywords: ['data structure', 'algorithm'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students collaborating over algorithms on a laptop',
        institutionName: 'University of Zambia',
      },
      {
        title: 'Computer Networks',
        matchKeywords: ['network', 'networking'],
        photo: '/photos/hero-student-library.jpg',
        photoAlt: 'Black student working on computer networking coursework on a laptop',
        institutionName: 'Mukuba University',
        suggestedCode: 'DCS 110',
      },
      {
        title: 'Cybersecurity',
        matchKeywords: ['cybersecurity', 'cyber security', 'ethical hacking', 'hacking', 'security'],
        photo: '/photos/databases.png',
        photoAlt: 'Cybersecurity and systems protection study visual',
        institutionName: 'Mulungushi University',
      },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    courses: [
      {
        title: 'Banking and Finance',
        matchKeywords: ['banking', 'finance', 'financial'],
        photo: '/photos/exampapers.png',
        photoAlt: 'Business and finance past papers and study materials visual',
        institutionName: 'Cavendish University Zambia',
        suggestedCode: 'BA BF',
      },
      {
        title: 'Business Administration',
        matchKeywords: ['management', 'business admin', 'leadership'],
        photo: '/photos/dba.png',
        photoAlt: 'Business administration and management study visual',
        institutionName: 'Cavendish University Zambia',
        suggestedCode: 'BBA',
      },
      {
        title: 'Economics',
        matchKeywords: ['economics', 'macroeconomics', 'microeconomics'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students discussing economics over an open textbook',
        institutionName: 'Cavendish University Zambia',
        suggestedCode: 'BAEcon',
      },
      {
        title: 'Accounting and Finance',
        matchKeywords: ['accounting', 'bookkeeping', 'audit'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student reviewing accounting notes at a library desk',
        institutionName: 'Chalimbana University',
      },
      {
        title: 'Marketing',
        matchKeywords: ['marketing', 'brand'],
        photo: '/photos/careerGuidance.png',
        photoAlt: 'Marketing and business strategy study visual',
        institutionName: 'University of Lusaka',
      },
      {
        title: 'Entrepreneurship',
        matchKeywords: ['entrepreneurship', 'startup', 'venture'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black university student carrying study materials near campus trees',
        institutionName: 'University of Lusaka',
      },
    ],
  },
  {
    id: 'health-sciences',
    label: 'Health Sciences',
    courses: [
      {
        title: 'Chemistry for Medical & Health Sciences',
        matchKeywords: ['medical chemistry', 'health chemistry', 'che 1010'],
        photo: '/photos/chem111.png',
        photoAlt: 'Medical and health sciences chemistry study visual',
        institutionName: 'University of Zambia',
        suggestedCode: 'CHE 1010',
      },
      {
        title: 'Basic Physiology',
        matchKeywords: ['physiology', 'anatomy'],
        photo: '/photos/bio111.png',
        photoAlt: 'Human physiology and life sciences study visual',
        institutionName: 'University of Zambia',
        suggestedCode: 'BIO 2701',
      },
      {
        title: 'Basic Microbiology',
        matchKeywords: ['microbiology', 'bacteriology', 'virology'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black student studying microbiology on a laptop',
        institutionName: 'University of Zambia',
        suggestedCode: 'BIO 2302',
      },
      {
        title: 'Medicine and Surgery',
        matchKeywords: ['medicine', 'surgery', 'mbchb', 'clinical'],
        photo: '/photos/expertTutors.png',
        photoAlt: 'Medical studies mentoring and coursework visual',
        institutionName: 'Cavendish University Zambia',
        suggestedCode: 'MBChB',
      },
      {
        title: 'Public Health',
        matchKeywords: ['public health', 'epidemiology'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students working together on public health research',
        institutionName: 'University of Lusaka',
      },
      {
        title: 'Nursing & Midwifery Sciences',
        matchKeywords: ['nursing', 'midwifery'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students studying health sciences textbooks together',
        institutionName: 'Cavendish University Zambia',
      },
    ],
  },
  {
    id: 'social-sciences',
    label: 'Social Sciences',
    courses: [
      {
        title: 'Communication Skills',
        matchKeywords: ['communication', 'journalism', 'media', 'academic writing'],
        photo: '/photos/e-book&notes.png',
        photoAlt: 'Communication skills and academic writing notes visual',
        institutionName: 'Copperbelt University',
        suggestedCode: 'LA 111',
      },
      {
        title: 'Sensation and Perceptual Organization',
        matchKeywords: ['psychology', 'perceptual', 'sensation'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black female student holding psychology notes near campus trees',
        institutionName: 'Mulungushi University',
        suggestedCode: 'PSY-242',
      },
      {
        title: 'Introduction to Education',
        matchKeywords: ['education', 'pedagogy', 'teaching'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student studying education notes in a library',
        institutionName: 'Kwame Nkrumah University',
        suggestedCode: 'EDU 100',
      },
      {
        title: 'Development Studies',
        matchKeywords: ['development studies'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students collaborating on development studies research',
        institutionName: 'Cavendish University Zambia',
      },
      {
        title: 'Governance and Leadership',
        matchKeywords: ['political science', 'governance', 'leadership'],
        photo: '/photos/careerGuidance.png',
        photoAlt: 'Governance and leadership study visual',
        institutionName: 'University of Lusaka',
      },
      {
        title: 'Sociology',
        matchKeywords: ['sociology'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students discussing sociology readings at a table',
        institutionName: 'University of Zambia',
      },
    ],
  },
];

export interface MatchableDbCourse {
  id: string;
  code: string;
  title: string;
  thumbnail?: string | null;
  category?: string | null;
  year?: number | null;
  yearNumber?: number | null;
  period?: string | null;
  institutionName?: string | null;
  programmeName?: string | null;
  programmeShortName?: string | null;
  href: string;
}

export function matchDbCourse(
  item: SubjectCourseItem,
  dbCourses: ReadonlyArray<MatchableDbCourse>,
): MatchableDbCourse | null {
  const lowerTitle = item.title.toLowerCase();
  const normalizedSuggested = item.suggestedCode?.replace(/[\s-]/g, '').toLowerCase();
  for (const course of dbCourses) {
    const cTitle = course.title.toLowerCase();
    const cCode = course.code.toLowerCase();
    const normalizedCode = cCode.replace(/[\s-]/g, '');
    if (normalizedSuggested && normalizedCode === normalizedSuggested) return course;
    if (cTitle.includes(lowerTitle)) return course;
    if (
      item.matchKeywords.some(
        (kw) => kw.length >= 3 && (cTitle.includes(kw) || (kw.length === 3 && cCode.startsWith(kw))),
      )
    ) {
      return course;
    }
  }
  return null;
}

export function formatDbCourseMeta(course: MatchableDbCourse): string {
  const parts: string[] = [];
  const prog = course.programmeShortName?.trim() || course.programmeName?.trim();
  if (prog) parts.push(prog);
  const yearVal = course.yearNumber ?? course.year;
  if (typeof yearVal === 'number' && yearVal > 0) parts.push(`Year ${yearVal}`);
  const trimmed = course.period?.trim();
  if (trimmed) {
    parts.push(/semester|term|trimester|block|quarter/i.test(trimmed) ? trimmed : `Semester ${trimmed}`);
  }
  return parts.join(' · ');
}

/**
 * Derive typical Year (and Semester when clearly encoded) from a verified
 * Zambian university course code (e.g. "BIO 1401" -> "Year 1 · Semester 1",
 * "CHE-412" -> "Year 4 · Semester 2", "MA 110" -> "Year 1"). Returns null when
 * no numeric level exists so we never guess.
 */
export function deriveCatalogCourseLevel(code?: string | null): string | null {
  if (!code) return null;
  const match = code.match(/(\d{3,4})/);
  if (!match) return null;
  const digits = match[1];
  const yearDigit = Number(digits[0]);
  if (yearDigit < 1 || yearDigit > 7) return null;
  const lastDigit = Number(digits[digits.length - 1]);
  if (digits.length === 4 && (lastDigit === 1 || lastDigit === 2)) {
    return `Year ${yearDigit} · Semester ${lastDigit}`;
  }
  if (digits.length === 3 && (lastDigit === 1 || lastDigit === 2)) {
    return `Year ${yearDigit} · Semester ${lastDigit}`;
  }
  return `Year ${yearDigit}`;
}
