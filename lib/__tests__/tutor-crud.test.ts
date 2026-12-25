import { describe, it, expect, vi, type Mock } from 'vitest';

const mockTransaction = vi.fn();
const mockPrisma = {
  user: {
    findUnique: vi.fn().mockResolvedValue({ id: 'test-user', clerkId: 'test-user-id', role: 'ADMIN', institutionId: 'test-institution', email: 'admin@test.com' }),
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
  tutor: { findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue({ id: 'tutor-1', institutionId: 'test-institution' }), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  university: { findUnique: vi.fn(), findMany: vi.fn() },
  legacyUniversity: { findMany: vi.fn() },
  academicLevel: { findUnique: vi.fn(), findMany: vi.fn() },
  academicPeriod: { findMany: vi.fn() },
  branch: { findMany: vi.fn() },
  securityAuditEvent: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
  $transaction: mockTransaction,
};

mockTransaction.mockImplementation(async (callback) => callback(mockPrisma));

vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }));

const prisma = mockPrisma;

describe('createTutor', () => {
  it('validates full name minimum length', async () => {
    const { createTutor } = await import('@/lib/actions/tutor-crud');
    await expect(createTutor({
      fullName: 'A',
      email: 'tutor@test.com',
    })).rejects.toThrow();
  });

  it('validates email format', async () => {
    const { createTutor } = await import('@/lib/actions/tutor-crud');
    await expect(createTutor({
      fullName: 'John Doe',
      email: 'not-an-email',
    })).rejects.toThrow();
  });

  it('checks email uniqueness', async () => {
    (prisma.tutor.findUnique as unknown as Mock).mockResolvedValue({ id: 'existing' });

    const { createTutor } = await import('@/lib/actions/tutor-crud');
    await expect(createTutor({
      fullName: 'John Doe',
      email: 'tutor@test.com',
    })).rejects.toThrow('already exists');
  });

  it('creates tutor with valid data', async () => {
    (prisma.tutor.findUnique as unknown as Mock).mockResolvedValue(null);
    (prisma.tutor.create as unknown as Mock).mockResolvedValue({
      id: 'tutor-1',
      fullName: 'John Doe',
      email: 'tutor@test.com',
    });

    const { createTutor } = await import('@/lib/actions/tutor-crud');
    const result = await createTutor({
      fullName: 'John Doe',
      email: 'tutor@test.com',
    });

    expect(result.fullName).toBe('John Doe');
    expect(prisma.tutor.create).toHaveBeenCalled();
    expect(prisma.tutor.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ institutionId: 'test-institution' }),
    }));
  });

  it('rejects tutor creation in another institution', async () => {
    const { createTutor } = await import('@/lib/actions/tutor-crud');
    await expect(createTutor({
      fullName: 'John Doe',
      email: 'tutor@test.com',
      institutionId: 'other-institution',
    })).rejects.toThrow('own institution');
    expect(prisma.tutor.create).not.toHaveBeenCalled();
  });
});

describe('updateTutor', () => {
  it('validates full name minimum length', async () => {
    const { updateTutor } = await import('@/lib/actions/tutor-crud');
    await expect(updateTutor('tutor-1', { fullName: 'A' })).rejects.toThrow();
  });

  it('validates email format', async () => {
    const { updateTutor } = await import('@/lib/actions/tutor-crud');
    await expect(updateTutor('tutor-1', { email: 'not-an-email' })).rejects.toThrow();
  });

  it('does not update a tutor outside the admin institution', async () => {
    (prisma.tutor.findFirst as unknown as Mock).mockResolvedValueOnce(null);
    const { updateTutor } = await import('@/lib/actions/tutor-crud');
    await expect(updateTutor('tutor-from-another-institution', { isActive: false })).rejects.toThrow('Tutor not found');
    expect(prisma.tutor.update).not.toHaveBeenCalled();
  });
});

describe('toggleTutorStatus', () => {
  it('updates tutor active status', async () => {
    (prisma.tutor.update as unknown as Mock).mockResolvedValue({ id: 'tutor-1', isActive: false });

    const { toggleTutorStatus } = await import('@/lib/actions/tutor-crud');
    await toggleTutorStatus('tutor-1', false);

    expect(prisma.tutor.update).toHaveBeenCalledWith({
      where: { id: 'tutor-1', institutionId: 'test-institution' },
      data: { isActive: false },
    });
  });
});

describe('deleteTutor', () => {
  it('deletes the tutor', async () => {
    (prisma.tutor.delete as unknown as Mock).mockResolvedValue({ id: 'tutor-1' });

    const { deleteTutor } = await import('@/lib/actions/tutor-crud');
    await deleteTutor('tutor-1');

    expect(prisma.tutor.delete).toHaveBeenCalledWith({
      where: { id: 'tutor-1', institutionId: 'test-institution' },
    });
  });
});

describe('listInstitutions', () => {
  it('returns institutions ordered by name', async () => {
    (prisma.university.findMany as unknown as Mock).mockResolvedValue([
      { id: '1', name: 'University A', slug: 'ua' },
    ]);

    const { listInstitutions } = await import('@/lib/actions/tutor-crud');
    const result = await listInstitutions();

    expect(result).toHaveLength(1);
    expect(prisma.university.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { name: 'asc' } })
    );
  });
});

describe('listCourses', () => {
  it('returns only published courses scoped to admin institution', async () => {
    (prisma.course.findMany as unknown as Mock).mockResolvedValue([]);

    const { listCourses } = await import('@/lib/actions/tutor-crud');
    await listCourses();

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isPublished: true, programme: { institutionId: 'test-institution' } },
        take: 100,
      })
    );
  });
});
