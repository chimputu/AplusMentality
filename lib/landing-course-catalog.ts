// lib/landing-course-catalog.ts
// Editable subject tabs & course list for the public landing page.
// Admins can update this file (or wire it to a CMS/setting later) without adding
// fake Course rows to the database.
//
// Matching rule:
//   - If a course exists in Postgres (matched by title keywords), render its REAL
//     code, institution, programme, year, semester, and link.
//   - Otherwise render "Coming soon" with a "Request this course" button —
//     never invent course codes, years, semesters, or resource counts.

export interface SubjectCourseItem {
  title: string;
  matchKeywords: string[];
  photo: string;
  photoAlt: string;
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
        title: 'Biology',
        matchKeywords: ['biology', 'bio'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black university students collaborating over a textbook at a study table',
      },
      {
        title: 'Chemistry',
        matchKeywords: ['chemistry', 'chem'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student writing notes with open textbooks and a laptop in a library',
      },
      {
        title: 'Physics',
        matchKeywords: ['physics', 'phy'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black male university student studying physics on a laptop in a library',
      },
      {
        title: 'Mathematics',
        matchKeywords: ['mathematics', 'maths', 'calculus', 'algebra', 'mat'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student revising mathematics notes in a library',
      },
      {
        title: 'Statistics',
        matchKeywords: ['statistics', 'statistical', 'probability', 'stat'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students reviewing coursework together on a laptop',
      },
    ],
  },
  {
    id: 'computer-science',
    label: 'Computer Science',
    courses: [
      {
        title: 'Programming',
        matchKeywords: ['programming', 'python', 'java', 'coding'],
        photo: '/photos/hero-student-library.jpg',
        photoAlt: 'Black male student working on a laptop beside a library window',
      },
      {
        title: 'Data Structures and Algorithms',
        matchKeywords: ['data structure', 'algorithm'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students studying algorithms together on a laptop',
      },
      {
        title: 'Databases',
        matchKeywords: ['database', 'sql', 'dbms'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black university student studying databases on a laptop',
      },
      {
        title: 'Computer Networks',
        matchKeywords: ['network', 'networking'],
        photo: '/photos/hero-student-library.jpg',
        photoAlt: 'Black student working on computer networking coursework on a laptop',
      },
      {
        title: 'Machine Learning',
        matchKeywords: ['machine learning', 'artificial intelligence', 'data science'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students preparing computing projects on a laptop',
      },
      {
        title: 'Cybersecurity',
        matchKeywords: ['cybersecurity', 'cyber security', 'ethical hacking', 'hacking', 'security'],
        photo: '/photos/hero-student-library.jpg',
        photoAlt: 'Black male student studying cybersecurity on a laptop in a library',
      },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    courses: [
      {
        title: 'Accounting',
        matchKeywords: ['accounting', 'bookkeeping', 'audit'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student reviewing accounting notes at a library desk',
      },
      {
        title: 'Economics',
        matchKeywords: ['economics', 'macroeconomics', 'microeconomics'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students discussing economics over an open textbook',
      },
      {
        title: 'Management',
        matchKeywords: ['management', 'business admin', 'leadership'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black female student holding a folder and backpack near campus trees',
      },
      {
        title: 'Marketing',
        matchKeywords: ['marketing', 'brand'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black university students collaborating on a laptop',
      },
      {
        title: 'Entrepreneurship',
        matchKeywords: ['entrepreneurship', 'startup', 'venture'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students planning a project together at a table',
      },
    ],
  },
  {
    id: 'health-sciences',
    label: 'Health Sciences',
    courses: [
      {
        title: 'Anatomy',
        matchKeywords: ['anatomy'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student revising health science notes in a library',
      },
      {
        title: 'Physiology',
        matchKeywords: ['physiology'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students studying textbooks together at a desk',
      },
      {
        title: 'Nursing Fundamentals',
        matchKeywords: ['nursing'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black female student walking near trees with a folder and backpack',
      },
      {
        title: 'Public Health',
        matchKeywords: ['public health', 'epidemiology'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students working together on health research',
      },
      {
        title: 'Pharmacology',
        matchKeywords: ['pharmacology', 'pharmacy'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Black student studying science coursework on a laptop',
      },
    ],
  },
  {
    id: 'social-sciences',
    label: 'Social Sciences',
    courses: [
      {
        title: 'Psychology',
        matchKeywords: ['psychology'],
        photo: '/photos/course-campus-trees.jpg',
        photoAlt: 'Black female student holding study notes near trees',
      },
      {
        title: 'Sociology',
        matchKeywords: ['sociology'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students discussing sociology readings at a table',
      },
      {
        title: 'Development Studies',
        matchKeywords: ['development studies'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Black students collaborating on research on a laptop',
      },
      {
        title: 'Political Science',
        matchKeywords: ['political science', 'governance'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Black female student taking notes with books in a library',
      },
      {
        title: 'Communication',
        matchKeywords: ['communication', 'journalism', 'media'],
        photo: '/photos/course-group-study.jpg',
        photoAlt: 'Black students collaborating around study materials',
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
  for (const course of dbCourses) {
    const cTitle = course.title.toLowerCase();
    const cCode = course.code.toLowerCase();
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
