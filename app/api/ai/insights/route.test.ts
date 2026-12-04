import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  attemptFindMany: vi.fn(),
  courseFindMany: vi.fn(),
  chatWithAI: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    assessmentAttempt: { findMany: mocks.attemptFindMany },
    course: { findMany: mocks.courseFindMany },
  },
}));
vi.mock('@/lib/ai/openrouter', () => ({ chatWithAI: mocks.chatWithAI }));

import { POST } from './route';

describe('POST /api/ai/insights', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      name: 'Student',
      institution: { name: 'Example Institution' },
      programme: { name: 'Computing', shortName: 'CS' },
      programmeId: 'programme-id',
      year: 1,
      period: 'semester-1',
    });
    mocks.attemptFindMany.mockReset().mockResolvedValue([]);
    mocks.courseFindMany.mockReset().mockResolvedValue([]);
    mocks.chatWithAI.mockReset().mockResolvedValue('[]');
  });

  it('fetches the signed-in student’s attempts by Clerk ID', async () => {
    const response = await POST(new NextRequest('http://localhost/api/ai/insights', {
      method: 'POST',
    }));

    expect(response.status).toBe(200);
    expect(mocks.attemptFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'clerk-student-id', submittedAt: { not: null } },
    }));
  });
});