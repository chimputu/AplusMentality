import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  courseFindUnique: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  enrollmentCreate: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ requireAuth: mocks.requireAuth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    course: { findUnique: mocks.courseFindUnique },
    enrollment: {
      findUnique: mocks.enrollmentFindUnique,
      create: mocks.enrollmentCreate,
    },
  },
}));

import { POST } from './route';

describe('POST /api/enrollments (self-enrolment hardening)', () => {
  beforeEach(() => {
    mocks.requireAuth.mockReset().mockResolvedValue({
      userId: 'clerk-student',
      user: {
        id: 'db-student',
        name: 'Alice Banda',
        firstName: 'Alice',
        institutionId: 'inst-1',
        programmeId: 'prog-1',
      },
    });
    mocks.courseFindUnique.mockReset().mockResolvedValue({
      id: 'course-1',
      programmeId: 'prog-1',
      programme: { institutionId: 'inst-1' },
    });
    mocks.enrollmentFindUnique.mockReset().mockResolvedValue(null);
    mocks.enrollmentCreate.mockReset().mockResolvedValue({});
  });

  it('blocks enrollment when the student still has a placeholder name like user_1793666163753', async () => {
    mocks.requireAuth.mockResolvedValueOnce({
      userId: 'clerk-temp',
      user: {
        id: 'db-temp',
        name: 'user_1793666163753',
        firstName: null,
        institutionId: 'inst-1',
        programmeId: 'prog-1',
      },
    });
    const req = new NextRequest('http://localhost/api/enrollments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ courseId: 'course-1' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe('REAL_NAME_REQUIRED');
    expect(mocks.enrollmentCreate).not.toHaveBeenCalled();
  });

  it('rejects CARRIED status from students with 403', async () => {
    const req = new NextRequest('http://localhost/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: 'course-1', status: 'CARRIED' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.enrollmentCreate).not.toHaveBeenCalled();
  });

  it('rejects courses from another institution with 403', async () => {
    mocks.courseFindUnique.mockResolvedValueOnce({
      id: 'course-other-inst',
      programmeId: 'prog-1',
      programme: { institutionId: 'inst-other' },
    });

    const req = new NextRequest('http://localhost/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: 'course-other-inst' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.enrollmentCreate).not.toHaveBeenCalled();
  });

  it('rejects courses from another programme in the same institution with 403', async () => {
    mocks.courseFindUnique.mockResolvedValueOnce({
      id: 'course-other-prog',
      programmeId: 'prog-other',
      programme: { institutionId: 'inst-1' },
    });

    const req = new NextRequest('http://localhost/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: 'course-other-prog' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.enrollmentCreate).not.toHaveBeenCalled();
  });

  it('allows same institution and programme and forces ACTIVE / SELF_ENROL', async () => {
    const req = new NextRequest('http://localhost/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: 'course-1' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mocks.enrollmentCreate).toHaveBeenCalledWith({
      data: {
        courseId: 'course-1',
        userId: 'clerk-student',
        status: 'ACTIVE',
        source: 'SELF_ENROL',
        progress: 0,
      },
    });
  });
});
