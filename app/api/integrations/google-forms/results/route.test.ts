import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { signStudentFormToken } from '@/lib/integrations/google-forms';

const mocks = vi.hoisted(() => ({
  assessmentFindFirst: vi.fn(),
  assessmentUpdate: vi.fn(),
  userFindUnique: vi.fn(),
  enrollmentFindFirst: vi.fn(),
  formResponseFindUnique: vi.fn(),
  formResponseUpsert: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: {
      findFirst: mocks.assessmentFindFirst,
      update: mocks.assessmentUpdate,
    },
    user: { findUnique: mocks.userFindUnique },
    enrollment: { findFirst: mocks.enrollmentFindFirst },
    formResponse: {
      findUnique: mocks.formResponseFindUnique,
      upsert: mocks.formResponseUpsert,
    },
  },
}));

import { POST } from './route';

function makeSignedReq(bodyObj: Record<string, unknown>, secret: string, overrideSig?: string) {
  const raw = JSON.stringify(bodyObj);
  const sig = overrideSig ?? createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
  return new NextRequest('http://localhost/api/integrations/google-forms/results', {
    method: 'POST',
    body: raw,
    headers: { 'x-signature': sig },
  });
}

describe('POST /api/integrations/google-forms/results', () => {
  const SECRET = 'results-webhook-secret';

  beforeEach(() => {
    process.env.GOOGLE_FORMS_WEBHOOK_SECRET = SECRET;
    delete process.env.GOOGLE_FORMS_TOKEN_SECRET;
    mocks.assessmentFindFirst.mockReset().mockResolvedValue({
      id: 'asm-1',
      openAt: null,
      dueDate: null,
      closeAt: null,
      passingScore: 50,
      passMarkOverride: false,
      course: { id: 'course-1', programme: { institutionId: 'inst-1' } },
      retakeWindows: [],
    });
    mocks.assessmentUpdate.mockReset().mockResolvedValue({});
    mocks.userFindUnique.mockReset().mockResolvedValue({
      clerkId: 'clerk-student-1',
      email: 'alice@mu.ac.zm',
    });
    mocks.enrollmentFindFirst.mockReset().mockResolvedValue({ status: 'ACTIVE' });
    mocks.formResponseFindUnique.mockReset().mockResolvedValue(null);
    mocks.formResponseUpsert.mockReset().mockResolvedValue({});
  });

  it('rejects bad signatures', async () => {
    const res = await POST(
      makeSignedReq({ formId: 'f1', sentAt: new Date().toISOString(), results: [] }, SECRET, 'f'.repeat(64)),
    );
    expect(res.status).toBe(401);
    expect(mocks.formResponseUpsert).not.toHaveBeenCalled();
  });

  it('rejects stale requests older than 5 minutes', async () => {
    const res = await POST(
      makeSignedReq(
        {
          formId: 'f1',
          sentAt: new Date(Date.now() - 10 * 60_000).toISOString(),
          results: [],
        },
        SECRET,
      ),
    );
    expect(res.status).toBe(401);
    expect(mocks.formResponseUpsert).not.toHaveBeenCalled();
  });

  it('upserts matched results idempotently on unique responseId with MU grade mapping', async () => {
    const token = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    const payload = {
      formId: 'form-1',
      sentAt: new Date().toISOString(),
      results: [
        {
          responseId: 'resp-1',
          email: 'alice@mu.ac.zm',
          token,
          score: 86,
          total: 100,
          hasManual: false,
          submittedAt: '2026-12-26T14:55:00Z',
        },
      ],
    };

    // First sync
    const res1 = await POST(makeSignedReq(payload, SECRET));
    expect(res1.status).toBe(200);
    // Duplicate re-sync with changed score (e.g. lecturer adjusted score in Google Forms from 86 -> 49)
    const updatedPayload = {
      ...payload,
      results: [{ ...payload.results[0], score: 49 }],
    };
    const res2 = await POST(makeSignedReq(updatedPayload, SECRET));
    expect(res2.status).toBe(200);

    expect(mocks.formResponseUpsert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { responseId: 'resp-1' },
        create: expect.objectContaining({
          userId: 'clerk-student-1',
          score: 86,
          total: 100,
          percentage: 86,
          passed: true,
          gradeLetter: 'A+',
          gradePoints: 2.5,
          status: 'GRADED',
        }),
      }),
    );

    expect(mocks.formResponseUpsert).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { responseId: 'resp-1' },
        update: expect.objectContaining({
          score: 49,
          total: 100,
          percentage: 49,
          passed: false,
          gradeLetter: 'D+',
          gradePoints: 0,
          status: 'GRADED',
        }),
      }),
    );
  });

  it('marks ungraded paragraph responses as PROVISIONAL with null pass/fail/grade', async () => {
    const token = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    const res = await POST(
      makeSignedReq(
        {
          formId: 'form-1',
          sentAt: new Date().toISOString(),
          results: [
            {
              responseId: 'resp-manual',
              email: 'alice@mu.ac.zm',
              token,
              score: 50,
              total: 100,
              hasManual: true,
              manualGraded: false,
            },
          ],
        },
        SECRET,
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.provisionalCount).toBe(1);
    expect(mocks.formResponseUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          status: 'PROVISIONAL',
          hasManual: true,
          gradeLetter: null,
          gradePoints: null,
          passed: null,
          gradedAt: null,
        }),
      }),
    );
  });

  it('finalizes paragraph responses to GRADED with MU grade once manualGraded=true', async () => {
    const token = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    const res = await POST(
      makeSignedReq(
        {
          formId: 'form-1',
          sentAt: new Date().toISOString(),
          results: [
            {
              responseId: 'resp-manual-done',
              email: 'alice@mu.ac.zm',
              token,
              score: 75,
              total: 100,
              hasManual: true,
              manualGraded: true,
            },
          ],
        },
        SECRET,
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.provisionalCount).toBe(0);
    expect(body.matchedCount).toBe(1);
    expect(mocks.formResponseUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          status: 'GRADED',
          hasManual: true,
          percentage: 75,
          passed: true,
          gradeLetter: 'B+',
          gradePoints: 1.5,
        }),
      }),
    );
  });

  it('skips responses submitted after closeAt unless covered by a retake window', async () => {
    const token = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    mocks.assessmentFindFirst.mockResolvedValueOnce({
      id: 'asm-1',
      openAt: new Date('2026-12-20T08:00:00Z'),
      dueDate: new Date('2026-12-25T17:00:00Z'),
      closeAt: new Date('2026-12-25T17:00:00Z'),
      passingScore: 50,
      passMarkOverride: false,
      course: { id: 'course-1', programme: { institutionId: 'inst-1' } },
      retakeWindows: [
        {
          id: 'rw-1',
          title: 'Extended window',
          openAt: new Date('2026-12-26T08:00:00Z'),
          closeAt: new Date('2026-12-28T17:00:00Z'),
          extraAttempts: null,
          studentIds: ['clerk-student-1'],
          appliesToCarried: false,
        },
      ],
    });

    const res = await POST(
      makeSignedReq(
        {
          formId: 'form-1',
          sentAt: new Date().toISOString(),
          results: [
            {
              responseId: 'resp-late',
              email: 'alice@mu.ac.zm',
              token,
              score: 80,
              total: 100,
              submittedAt: '2026-12-25T20:00:00Z', // after closeAt, before retake window
            },
            {
              responseId: 'resp-retake-ok',
              email: 'alice@mu.ac.zm',
              token,
              score: 80,
              total: 100,
              submittedAt: '2026-12-26T12:00:00Z', // inside retake window
            },
          ],
        },
        SECRET,
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lateCount).toBe(1);
    expect(body.matchedCount).toBe(1);
    expect(mocks.formResponseUpsert).toHaveBeenCalledTimes(1);
    expect(mocks.formResponseUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { responseId: 'resp-retake-ok' } }),
    );
  });

  it('rejects scores below 0 or above total', async () => {
    const token = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    const res = await POST(
      makeSignedReq(
        {
          formId: 'form-1',
          sentAt: new Date().toISOString(),
          results: [
            { responseId: 'resp-neg', email: 'alice@mu.ac.zm', token, score: -1, total: 100 },
            { responseId: 'resp-over', email: 'alice@mu.ac.zm', token, score: 101, total: 100 },
          ],
        },
        SECRET,
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.invalidScoreCount).toBe(2);
    expect(body.matchedCount).toBe(0);
    expect(mocks.formResponseUpsert).not.toHaveBeenCalled();
  });

  it('queues unmatched students (bad token or email mismatch) with userId=null and status=UNMATCHED', async () => {
    const badToken = signStudentFormToken(
      { userId: 'clerk-student-1', assessmentId: 'asm-1', email: 'alice@mu.ac.zm' },
      SECRET,
    );
    const res = await POST(
      makeSignedReq(
        {
          formId: 'form-1',
          sentAt: new Date().toISOString(),
          results: [
            {
              responseId: 'resp-missing-token',
              email: 'unknown@mu.ac.zm',
              token: '',
              score: 60,
              total: 100,
              hasManual: false,
            },
            {
              responseId: 'resp-email-mismatch',
              email: 'someone.else@mu.ac.zm',
              token: badToken,
              score: 70,
              total: 100,
              hasManual: false,
            },
          ],
        },
        SECRET,
      ),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.unmatchedCount).toBe(2);
    expect(body.matchedCount).toBe(0);
    expect(mocks.formResponseUpsert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        create: expect.objectContaining({
          userId: null,
          status: 'UNMATCHED',
          matchReason: 'MISSING_TOKEN',
        }),
      }),
    );
    expect(mocks.formResponseUpsert).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        create: expect.objectContaining({
          userId: null,
          status: 'UNMATCHED',
          matchReason: 'EMAIL_MISMATCH',
        }),
      }),
    );
  });
});
