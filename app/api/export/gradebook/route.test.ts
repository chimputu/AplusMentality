import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  assessmentFindUnique: vi.fn(),
  attemptFindMany: vi.fn(),
  checkCourseManageAccess: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/course-access', () => ({
  checkCourseManageAccess: mocks.checkCourseManageAccess,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: { findUnique: mocks.assessmentFindUnique },
    assessmentAttempt: { findMany: mocks.attemptFindMany },
    assignment: { findUnique: vi.fn() },
    assignmentSubmission: { findMany: vi.fn() },
  },
}));

import { GET } from './route';
import { pickCountingAttemptForStudent, selectCountingAttempts } from '@/lib/grading/gradebook';

describe('gradebook export (assessments + MU scale)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthUser.mockResolvedValue({
      userId: 'admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });
    mocks.assessmentFindUnique.mockResolvedValue({
      id: 'assess-1',
      title: 'Midterm Exam',
      courseId: 'course-a',
      passMarkOverride: false,
      passingScore: 50,
      course: {
        id: 'course-a',
        code: 'CS101',
        title: 'Intro to CS',
        programme: { institutionId: 'inst-a' },
      },
      questions: [{ points: 50 }, { points: 50 }],
    });
    mocks.checkCourseManageAccess.mockResolvedValue({ allowed: true, courseId: 'course-a', institutionId: 'inst-a' });
  });

  it('selects the best graded attempt per student and computes MU grade/points/status', () => {
    const rows = selectCountingAttempts(
      [
        {
          userId: 's1',
          attemptNumber: 1,
          score: 49,
          totalPoints: 100,
          percentage: 49,
          gradeLetter: 'D+',
          gradePoints: 0,
          passed: false,
          submittedAt: new Date('2026-01-01T10:00:00Z'),
          user: { name: 'Alice', email: 'alice@test.edu' },
        },
        {
          userId: 's1',
          attemptNumber: 2,
          score: 86,
          totalPoints: 100,
          percentage: 86,
          gradeLetter: 'A+',
          gradePoints: 2.5,
          passed: true,
          submittedAt: new Date('2026-01-02T10:00:00Z'),
          user: { name: 'Alice', email: 'alice@test.edu' },
        },
        {
          userId: 's2',
          attemptNumber: 1,
          score: 50,
          totalPoints: 100,
          percentage: 50,
          gradeLetter: 'C',
          gradePoints: 0.25,
          passed: true,
          submittedAt: new Date('2026-01-01T11:00:00Z'),
          user: { name: 'Bob', email: 'bob@test.edu' },
        },
        {
          userId: 's3',
          attemptNumber: 1,
          score: null,
          totalPoints: 100,
          percentage: null,
          gradeLetter: null,
          gradePoints: null,
          passed: null,
          submittedAt: new Date('2026-01-01T12:00:00Z'),
          user: { name: 'Carol', email: 'carol@test.edu' },
        },
      ],
      100,
      false,
      50,
    );

    const alice = rows.find((r) => r.userId === 's1')!;
    expect(alice.attemptNumber).toBe(2);
    expect(alice.percentage).toBe(86);
    expect(alice.gradeLetter).toBe('A+');
    expect(alice.gradePoints).toBe(2.5);
    expect(alice.statusLabel).toBe('Passed');

    const bob = rows.find((r) => r.userId === 's2')!;
    expect(bob.percentage).toBe(50);
    expect(bob.gradeLetter).toBe('C');
    expect(bob.gradePoints).toBe(0.25);
    expect(bob.statusLabel).toBe('Passed');

    const carol = rows.find((r) => r.userId === 's3')!;
    expect(carol.percentage).toBeNull();
    expect(carol.gradeLetter).toBeNull();
    expect(carol.statusLabel).toBe('Pending review');
  });

  it('exports CSV with MU percentage, letter, and points for 49%, 50%, 85%, 86%', async () => {
    mocks.attemptFindMany.mockResolvedValue([
      {
        userId: 's49',
        attemptNumber: 1,
        score: 49,
        totalPoints: 100,
        percentage: 49,
        gradeLetter: null,
        gradePoints: null,
        passed: false,
        submittedAt: new Date('2026-01-01T10:00:00Z'),
        user: { name: 'S49', email: 's49@test.edu' },
      },
      {
        userId: 's50',
        attemptNumber: 1,
        score: 50,
        totalPoints: 100,
        percentage: 50,
        gradeLetter: null,
        gradePoints: null,
        passed: true,
        submittedAt: new Date('2026-01-01T10:00:00Z'),
        user: { name: 'S50', email: 's50@test.edu' },
      },
      {
        userId: 's85',
        attemptNumber: 1,
        score: 85,
        totalPoints: 100,
        percentage: 85,
        gradeLetter: null,
        gradePoints: null,
        passed: true,
        submittedAt: new Date('2026-01-01T10:00:00Z'),
        user: { name: 'S85', email: 's85@test.edu' },
      },
      {
        userId: 's86',
        attemptNumber: 1,
        score: 86,
        totalPoints: 100,
        percentage: 86,
        gradeLetter: null,
        gradePoints: null,
        passed: true,
        submittedAt: new Date('2026-01-01T10:00:00Z'),
        user: { name: 'S86', email: 's86@test.edu' },
      },
    ]);

    const res = await GET(new Request('http://localhost/api/export/gradebook?assessmentId=assess-1&format=csv'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const csv = await res.text();
    expect(csv).toContain('S49,s49@test.edu,1,49,100,49%,D+,0,Failed');
    expect(csv).toContain('S50,s50@test.edu,1,50,100,50%,C,0.25,Passed');
    expect(csv).toContain('S85,s85@test.edu,1,85,100,85%,A,2,Passed');
    expect(csv).toContain('S86,s86@test.edu,1,86,100,86%,A+,2.5,Passed');
  });

  it('blocks cross-institution ADMIN with 403', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'admin-b',
      role: 'ADMIN',
      user: { id: 'db-admin-b', role: 'ADMIN', institutionId: 'inst-b' },
    });

    const res = await GET(new Request('http://localhost/api/export/gradebook?assessmentId=assess-1&format=csv'));
    expect(res.status).toBe(403);
  });

  it('selects latest graded attempt when keepBestScore is false and best when true', () => {
    const attempts = [
      {
        userId: 's1',
        attemptNumber: 1,
        score: 85,
        totalPoints: 100,
        percentage: 85,
        gradeLetter: 'A',
        gradePoints: 2,
        passed: true,
        submittedAt: new Date('2026-01-01T10:00:00Z'),
        user: { name: 'Alice', email: 'alice@test.edu' },
      },
      {
        userId: 's1',
        attemptNumber: 2,
        score: 50,
        totalPoints: 100,
        percentage: 50,
        gradeLetter: 'C',
        gradePoints: 0.25,
        passed: true,
        submittedAt: new Date('2026-01-02T10:00:00Z'),
        user: { name: 'Alice', email: 'alice@test.edu' },
      },
    ];

    const bestRows = selectCountingAttempts(attempts, 100, false, 50, true);
    expect(bestRows[0].attemptNumber).toBe(1);
    expect(bestRows[0].percentage).toBe(85);
    expect(bestRows[0].gradeLetter).toBe('A');

    const latestRows = selectCountingAttempts(attempts, 100, false, 50, false);
    expect(latestRows[0].attemptNumber).toBe(2);
    expect(latestRows[0].percentage).toBe(50);
    expect(latestRows[0].gradeLetter).toBe('C');

    expect(pickCountingAttemptForStudent(attempts, true, 100)?.attemptNumber).toBe(1);
    expect(pickCountingAttemptForStudent(attempts, false, 100)?.attemptNumber).toBe(2);
  });
});
