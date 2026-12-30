import { describe, expect, it } from 'vitest';
import {
  LANDING_SUBJECT_TABS,
  formatDbCourseMeta,
  matchDbCourse,
  type MatchableDbCourse,
} from '@/lib/landing-course-catalog';

const DB_COURSES: MatchableDbCourse[] = [
  {
    id: 'c1',
    code: 'ICT441',
    title: 'Advanced Ethical Hacking and Cyber Security',
    year: 1,
    period: '1',
    institutionName: 'Mulungushi University',
    programmeName: 'Bachelor of Science',
    programmeShortName: 'BSc',
    href: '/explore/mulungushi-university/courses/ICT441',
  },
  {
    id: 'c2',
    code: 'PHY102',
    title: 'Introduction to Physics',
    year: 1,
    period: null,
    institutionName: 'Mulungushi University',
    programmeName: 'Bachelor of Science',
    programmeShortName: 'BSc',
    href: '/explore/mulungushi-university/courses/PHY102',
  },
];

describe('landing-course-catalog', () => {
  it('contains all 5 requested subject tabs and exact course names', () => {
    const labels = LANDING_SUBJECT_TABS.map((t) => t.label);
    expect(labels).toEqual([
      'Natural Sciences',
      'Computer Science',
      'Business',
      'Health Sciences',
      'Social Sciences',
    ]);
    expect(LANDING_SUBJECT_TABS[0].courses.map((c) => c.title)).toEqual([
      'Biomolecules and Cells (Biology)',
      'General Chemistry',
      'Physics',
      'Mathematics I',
      'Statistical Analysis of Biological Data',
      'Bio-Processes & Research Techniques',
      'Animal Science & Livestock Production',
      'General Biology',
    ]);
    expect(LANDING_SUBJECT_TABS[1].courses.map((c) => c.title)).toEqual([
      'Introduction to Programming',
      'Introduction to Computing',
      'Databases',
      'Data Structures and Algorithms',
      'Computer Networks',
      'Cybersecurity',
    ]);
  });

  it('matches real DB courses without inventing missing items', () => {
    const csTab = LANDING_SUBJECT_TABS.find((t) => t.id === 'computer-science')!;
    const cyber = csTab.courses.find((c) => c.title === 'Cybersecurity')!;
    const databases = csTab.courses.find((c) => c.title === 'Databases')!;
    expect(matchDbCourse(cyber, DB_COURSES)?.code).toBe('ICT441');
    expect(matchDbCourse(databases, DB_COURSES)).toBeNull();
  });

  it('omits semester when a DB course has no semester', () => {
    expect(formatDbCourseMeta(DB_COURSES[0])).toBe('BSc · Year 1 · Semester 1');
    expect(formatDbCourseMeta(DB_COURSES[1])).toBe('BSc · Year 1');
  });
});
