import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requestLimiter: vi.fn(),
  userFindUnique: vi.fn(),
  tutorFindUnique: vi.fn(),
  tutorRequestCreate: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/rate-limit', () => ({
  createRateLimit: vi.fn(() => mocks.requestLimiter),
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    tutor: { findUnique: mocks.tutorFindUnique },
    tutorRequest: { create: mocks.tutorRequestCreate },
  },
}));

import { POST } from './route';

const validRequest = {
  courseNeeded: '  Mathematics  ',
  sessionType: 'GROUP',
  quotedRate: '125.50',
  preferredAt: '2026-12-05T09:30:00Z',
  message: '  I need help preparing for the exam.  ',
  studentPhone: '  +260 97 123 4567  ',
};

describe('POST /api/student/tutors/[id]/request', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.requestLimiter.mockReset().mockResolvedValue({ allowed: true, remaining: 4, resetIn: 60_000 });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      name: 'Student Name',
      email: 'student@example.test',
    });
    mocks.tutorFindUnique.mockReset().mockResolvedValue({ id: 'tutor-id', isActive: true });
    mocks.tutorRequestCreate.mockReset().mockResolvedValue({ id: 'request-id' });
  });

  it('validates, normalizes, and persists an allowed tutor request', async () => {
    const request = new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
      method: 'POST',
      body: JSON.stringify(validRequest),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'tutor-id' }) });

    expect(response.status).toBe(201);
    expect(mocks.requestLimiter).toHaveBeenCalledOnce();
    expect(mocks.requestLimiter.mock.calls[0][0]).not.toBe('clerk-student-id');
    expect(mocks.tutorRequestCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tutorId: 'tutor-id',
        studentId: 'database-student-id',
        courseNeeded: 'Mathematics',
        sessionType: 'GROUP',
        quotedRate: 125.5,
        preferredAt: '2026-12-05T09:30:00Z',
        studentPhone: '+260 97 123 4567',
        message: 'I need help preparing for the exam.',
      }),
    });
  });

  it.each([
    ['blank message', { ...validRequest, message: '   ' }],
    ['oversized message', { ...validRequest, message: 'x'.repeat(2001) }],
    ['unsupported session type', { ...validRequest, sessionType: 'VIP' }],
    ['negative rate', { ...validRequest, quotedRate: '-1' }],
    ['invalid preferred time', { ...validRequest, preferredAt: 'not-a-date' }],
    ['unrecognized field', { ...validRequest, adminNotes: 'override status' }],
  ])('rejects %s without creating a request', async (_label, body) => {
    const request = new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'tutor-id' }) });

    expect(response.status).toBe(400);
    expect(mocks.tutorRequestCreate).not.toHaveBeenCalled();
  });

  it('returns 400 for malformed JSON', async () => {
    const request = new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
      method: 'POST',
      body: '{',
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'tutor-id' }) });

    expect(response.status).toBe(400);
    expect(mocks.tutorRequestCreate).not.toHaveBeenCalled();
  });

  it('returns 429 when the distributed per-user limiter denies the request', async () => {
    mocks.requestLimiter.mockResolvedValueOnce({ allowed: false, remaining: 0, resetIn: 30_000 });
    const request = new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
      method: 'POST',
      body: JSON.stringify(validRequest),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'tutor-id' }) });

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('30');
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });
});