import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  universityFindMany: vi.fn(),
  universityFindUnique: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/clerk-org', () => ({ createClerkOrg: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique, findMany: mocks.userFindMany },
    university: { findMany: mocks.universityFindMany, findUnique: mocks.universityFindUnique },
  },
}));

import { fetchStudentsForDropdown, fetchTutorsForDropdown, fetchInstitutionsForDropdown } from '../data/dropdowns';
import { listInstitutions, getInstitution } from '../actions/institution-crud';

describe('C2 dropdowns and institution read auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated calls to dropdowns and institution reads', async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    await expect(fetchInstitutionsForDropdown()).rejects.toThrow('Unauthorized');
    await expect(fetchStudentsForDropdown()).rejects.toThrow('Unauthorized');
    await expect(listInstitutions()).rejects.toThrow('Unauthorized');
    await expect(getInstitution('inst-1')).rejects.toThrow('Unauthorized');
  });

  it('blocks STUDENT from fetching student/tutor email dropdowns', async () => {
    mocks.auth.mockResolvedValue({ userId: 'clerk-student-1' });
    mocks.userFindUnique.mockResolvedValue({ id: 'u1', role: 'STUDENT', institutionId: 'inst-1' });

    await expect(fetchStudentsForDropdown()).rejects.toThrow('Forbidden');
    await expect(fetchTutorsForDropdown()).rejects.toThrow('Forbidden');
    await expect(listInstitutions()).rejects.toThrow('Admin access required');
  });

  it('enforces tenant isolation for ADMIN on getInstitution and listInstitutions', async () => {
    mocks.auth.mockResolvedValue({ userId: 'clerk-admin-1' });
    mocks.userFindUnique.mockResolvedValue({ id: 'u2', role: 'ADMIN', institutionId: 'inst-unza' });
    mocks.universityFindMany.mockResolvedValue([]);
    mocks.universityFindUnique.mockResolvedValue({ id: 'inst-unza', name: 'UNZA' });

    await listInstitutions();
    expect(mocks.universityFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'inst-unza' }) })
    );

    await expect(getInstitution('inst-cbu')).rejects.toThrow('Unauthorized');
    await expect(getInstitution('inst-unza')).resolves.toEqual({ id: 'inst-unza', name: 'UNZA' });
  });
});
