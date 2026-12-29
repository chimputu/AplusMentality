import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requestLimiter: vi.fn(),
  userFindUnique: vi.fn(),
  tutorFindUnique: vi.fn(),
  courseFindUnique: vi.fn(),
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
    course: { findUnique: mocks.courseFindUnique },
    tutorRequest: { create: mocks.tutorRequestCreate },
  },
}));

import { POST } from './route';

const validRequest = {
  courseNeeded: '  Mathematics  ',
  sessionType: 'GROUP',
  deliveryMode: 'ONLINE',
  // Client-supplied rate MUST be ignored by the server.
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
    mocks.courseFindUnique.mockReset();
    mocks.tutorRequestCreate.mockReset().mockImplementation(async ({ data }) => ({
      id: 'request-id',
      ...data,
    }));
  });

  it('ignores client-supplied quotedRate and persists server-calculated GROUP price (K100)', async () => {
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
        deliveryMode: 'ONLINE',
        quotedRate: 100,
        currency: 'ZMW',
        priceConfirmed: true,
        preferredAt: '2026-12-05T09:30:00Z',
        studentPhone: '+260 97 123 4567',
        message: 'I need help preparing for the exam.',
      }),
    });
  });

  it.each([
    ['STANDARD', 150, true],
    ['HEAVY', 200, true],
    ['VERY_HEAVY', 250, true],
    [null, null, false],
  ] as const)('calculates individual price from course workload level %s on the server (ignoring spoofed price)', async (workloadLevel, expectedRate, expectedConfirmed) => {
    mocks.courseFindUnique.mockResolvedValueOnce({
      id: 'course-1',
      code: 'MAT101',
      title: 'Calculus I',
      tutoringWorkloadLevel: workloadLevel,
    });

    const request = new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
      method: 'POST',
      body: JSON.stringify({
        courseId: 'course-1',
        sessionType: 'PERSONAL',
        deliveryMode: 'HYBRID',
        quotedRate: '1.00', // Spoofed client price — must be ignored!
        message: 'Please help me with integration.',
      }),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'tutor-id' }) });
    expect(response.status).toBe(201);
    expect(mocks.tutorRequestCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        courseId: 'course-1',
        sessionType: 'PERSONAL',
        deliveryMode: 'HYBRID',
        workloadLevel,
        quotedRate: expectedRate,
        priceConfirmed: expectedConfirmed,
        currency: 'ZMW',
      }),
    });
  });

  it('snapshots the price at request time so later course workload changes do not alter earlier requests', async () => {
    const savedRequests: Array<Record<string, unknown>> = [];
    mocks.tutorRequestCreate.mockImplementation(async ({ data }) => {
      const record = { id: `req-${savedRequests.length + 1}`, ...data };
      savedRequests.push(record);
      return record;
    });

    // Request 1 when course is STANDARD (K150)
    mocks.courseFindUnique.mockResolvedValueOnce({
      id: 'course-1',
      code: 'ICT441',
      title: 'Ethical Hacking',
      tutoringWorkloadLevel: 'STANDARD',
    });
    const res1 = await POST(
      new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
        method: 'POST',
        body: JSON.stringify({ courseId: 'course-1', sessionType: 'PERSONAL', message: 'First booking' }),
      }),
      { params: Promise.resolve({ id: 'tutor-id' }) },
    );
    expect(res1.status).toBe(201);

    // Later, admin changes course workload to VERY_HEAVY (K250)
    mocks.courseFindUnique.mockResolvedValueOnce({
      id: 'course-1',
      code: 'ICT441',
      title: 'Ethical Hacking',
      tutoringWorkloadLevel: 'VERY_HEAVY',
    });
    const res2 = await POST(
      new NextRequest('http://localhost/api/student/tutors/tutor-id/request', {
        method: 'POST',
        body: JSON.stringify({ courseId: 'course-1', sessionType: 'PERSONAL', message: 'Second booking' }),
      }),
      { params: Promise.resolve({ id: 'tutor-id' }) },
    );
    expect(res2.status).toBe(201);

    // Saved snapshot for request 1 stays K150 (STANDARD); request 2 is K250 (VERY_HEAVY).
    expect(savedRequests[0].quotedRate).toBe(150);
    expect(savedRequests[0].workloadLevel).toBe('STANDARD');
    expect(savedRequests[1].quotedRate).toBe(250);
    expect(savedRequests[1].workloadLevel).toBe('VERY_HEAVY');
  });

  it.each([
    ['blank message', { ...validRequest, message: '   ' }],
    ['oversized message', { ...validRequest, message: 'x'.repeat(2001) }],
    ['unsupported session type', { ...validRequest, sessionType: 'VIP' }],
    ['unsupported delivery mode', { ...validRequest, deliveryMode: 'TELEPATHY' }],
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