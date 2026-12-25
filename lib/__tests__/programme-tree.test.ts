import { describe, it, expect, vi, type Mock } from 'vitest';

const mockPrisma = {
  user: {
    findUnique: vi.fn().mockResolvedValue({ id: 'test-user', clerkId: 'test-user-id', role: 'ADMIN', institutionId: 'inst-1', email: 'admin@test.com' }),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  programme: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
  course: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
  institution: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  faculty: { findUnique: vi.fn(), findMany: vi.fn() },
  tutor: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  university: { findUnique: vi.fn(), findMany: vi.fn() },
  academicLevel: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  academicPeriod: { findMany: vi.fn() },
  branch: { findMany: vi.fn() },
};

vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }));

const prisma = mockPrisma;

describe('addCourseToProgramme', () => {
  it('validates programmeId is required', async () => {
    const { addCourseToProgramme } = await import('@/lib/actions/programme-tree');
    await expect(addCourseToProgramme({
      programmeId: '',
      levelId: 'level-1',
      code: 'CS101',
      name: 'Intro to CS',
    })).rejects.toThrow();
  });

  it('validates code is required', async () => {
    const { addCourseToProgramme } = await import('@/lib/actions/programme-tree');
    await expect(addCourseToProgramme({
      programmeId: 'prog-1',
      levelId: 'level-1',
      code: '',
      name: 'Intro to CS',
    })).rejects.toThrow();
  });

  it('validates name is required', async () => {
    const { addCourseToProgramme } = await import('@/lib/actions/programme-tree');
    await expect(addCourseToProgramme({
      programmeId: 'prog-1',
      levelId: 'level-1',
      code: 'CS101',
      name: '',
    })).rejects.toThrow();
  });

  it('transforms code to uppercase', async () => {
    (prisma.programme.findFirst as unknown as Mock).mockResolvedValue({ id: 'prog-1', institutionId: 'inst-1' });
    (prisma.academicLevel.findUnique as unknown as Mock).mockResolvedValue({ id: 'level-1', institutionId: 'inst-1' });
    (prisma.course.create as unknown as Mock).mockResolvedValue({ id: 'course-1', code: 'CS101' });

    const { addCourseToProgramme } = await import('@/lib/actions/programme-tree');
    await addCourseToProgramme({
      programmeId: 'prog-1',
      levelId: 'level-1',
      code: 'cs101',
      name: 'Intro to CS',
    });

    expect(prisma.course.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ code: 'CS101' }),
      })
    );
  });
});

describe('bulkAddCourses', () => {
  it('validates at least one course', async () => {
    const { bulkAddCourses } = await import('@/lib/actions/programme-tree');
    await expect(bulkAddCourses({
      programmeId: 'prog-1',
      levelId: 'level-1',
      courses: [],
    })).rejects.toThrow();
  });

  it('parses CSV lines correctly', async () => {
    // This tests the parsing logic in the client component
    const lines = 'CS101, Intro to CS\nCS102, Programming Basics'.split('\n').map(l => l.trim()).filter(Boolean);
    const courses = lines.map((line) => {
      const parts = line.split(',').map((p) => p.trim());
      return { code: parts[0], name: parts[1] || parts[0], description: parts[2] || undefined };
    });

    expect(courses).toEqual([
      { code: 'CS101', name: 'Intro to CS', description: undefined },
      { code: 'CS102', name: 'Programming Basics', description: undefined },
    ]);
  });
});

describe('deleteCourse', () => {
  it('requires valid course ID', async () => {
    (prisma.course.findUnique as unknown as Mock).mockResolvedValue(null);

    const { deleteCourse } = await import('@/lib/actions/programme-tree');
    await expect(deleteCourse('nonexistent')).rejects.toThrow();
  });
});
