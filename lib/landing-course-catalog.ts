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
        photo: '/photos/course-science.jpg',
        photoAlt: 'University student studying science on a laptop',
      },
      {
        title: 'Chemistry',
        matchKeywords: ['chemistry', 'chem'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Student writing study notes on paper at a desk',
      },
      {
        title: 'Physics',
        matchKeywords: ['physics', 'phy'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'University student studying physics on a laptop',
      },
      {
        title: 'Mathematics',
        matchKeywords: ['mathematics', 'maths', 'calculus', 'algebra', 'mat'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Student working through mathematics equations on paper',
      },
      {
        title: 'Statistics',
        matchKeywords: ['statistics', 'statistical', 'probability', 'stat'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students collaborating on data and laptops in a library',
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
        photo: '/photos/course-computing.jpg',
        photoAlt: 'Student writing code on a laptop computer',
      },
      {
        title: 'Data Structures and Algorithms',
        matchKeywords: ['data structure', 'algorithm'],
        photo: '/photos/course-computing.jpg',
        photoAlt: 'Student studying algorithms on a laptop',
      },
      {
        title: 'Databases',
        matchKeywords: ['database', 'sql', 'dbms'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students studying databases together on laptops',
      },
      {
        title: 'Computer Networks',
        matchKeywords: ['network', 'networking'],
        photo: '/photos/course-computing.jpg',
        photoAlt: 'Student working on computer networking coursework',
      },
      {
        title: 'Machine Learning',
        matchKeywords: ['machine learning', 'artificial intelligence', 'data science'],
        photo: '/photos/course-computing.jpg',
        photoAlt: 'Student working on computing projects on a laptop',
      },
      {
        title: 'Cybersecurity',
        matchKeywords: ['cybersecurity', 'cyber security', 'ethical hacking', 'hacking', 'security'],
        photo: '/photos/course-computing.jpg',
        photoAlt: 'Student working on cybersecurity coursework on a laptop',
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
        photoAlt: 'Student reviewing accounting notes at a desk',
      },
      {
        title: 'Economics',
        matchKeywords: ['economics', 'macroeconomics', 'microeconomics'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students discussing economics with laptops',
      },
      {
        title: 'Management',
        matchKeywords: ['management', 'business admin', 'leadership'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students collaborating at a study table',
      },
      {
        title: 'Marketing',
        matchKeywords: ['marketing', 'brand'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Student studying business courses on a laptop',
      },
      {
        title: 'Entrepreneurship',
        matchKeywords: ['entrepreneurship', 'startup', 'venture'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'University students working together on a project',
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
        photoAlt: 'Student revising medical notes on paper',
      },
      {
        title: 'Physiology',
        matchKeywords: ['physiology'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Student studying health sciences on a laptop',
      },
      {
        title: 'Nursing Fundamentals',
        matchKeywords: ['nursing'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students collaborating in a library study session',
      },
      {
        title: 'Public Health',
        matchKeywords: ['public health', 'epidemiology'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students working together on health research',
      },
      {
        title: 'Pharmacology',
        matchKeywords: ['pharmacology', 'pharmacy'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Student studying coursework at a desk',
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
        photo: '/photos/course-science.jpg',
        photoAlt: 'Student studying psychology in a library',
      },
      {
        title: 'Sociology',
        matchKeywords: ['sociology'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students discussing coursework at a table',
      },
      {
        title: 'Development Studies',
        matchKeywords: ['development studies'],
        photo: '/photos/feature-assessments.jpg',
        photoAlt: 'Students collaborating on research in a library',
      },
      {
        title: 'Political Science',
        matchKeywords: ['political science', 'governance'],
        photo: '/photos/feature-past-papers.jpg',
        photoAlt: 'Student taking notes on study papers',
      },
      {
        title: 'Communication',
        matchKeywords: ['communication', 'journalism', 'media'],
        photo: '/photos/course-science.jpg',
        photoAlt: 'Student working on coursework on a laptop',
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
