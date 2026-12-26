import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  assessmentFindMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: { findMany: mocks.assessmentFindMany },
  },
}));

import { POST } from './route';

function sign(raw: string, secret: string) {
  return createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
}

describe('POST /api/integrations/google-forms/forms', () => {
  const SECRET = 'forms-webhook-secret';

  beforeEach(() => {
    process.env.GOOGLE_FORMS_WEBHOOK_SECRET = SECRET;
    mocks.assessmentFindMany.mockReset().mockResolvedValue([
      {
        id: 'asm-1',
        title: 'Quiz 1',
        googleFormId: 'form-abc-123',
        googleFormPrefillEntryId: 'entry.999',
        googleFormLastSyncedAt: new Date('2026-12-26T15:00:00Z'),
      },
    ]);
  });

  it('rejects requests with bad signature', async () => {
    const raw = JSON.stringify({ sentAt: new Date().toISOString() });
    const res = await POST(
      new NextRequest('http://localhost/api/integrations/google-forms/forms', {
        method: 'POST',
        body: raw,
        headers: { 'x-signature': '0'.repeat(64) },
      }),
    );
    expect(res.status).toBe(401);
    expect(mocks.assessmentFindMany).not.toHaveBeenCalled();
  });

  it('rejects stale requests older than 5 minutes', async () => {
    const stale = new Date(Date.now() - 6 * 60_000).toISOString();
    const raw = JSON.stringify({ sentAt: stale });
    const res = await POST(
      new NextRequest('http://localhost/api/integrations/google-forms/forms', {
        method: 'POST',
        body: raw,
        headers: { 'x-signature': sign(raw, SECRET) },
      }),
    );
    expect(res.status).toBe(401);
    expect(mocks.assessmentFindMany).not.toHaveBeenCalled();
  });

  it('returns active GOOGLE_FORM assessment IDs for a valid signed request', async () => {
    const raw = JSON.stringify({ sentAt: new Date().toISOString() });
    const res = await POST(
      new NextRequest('http://localhost/api/integrations/google-forms/forms', {
        method: 'POST',
        body: raw,
        headers: { 'x-signature': sign(raw, SECRET) },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.forms).toEqual([
      {
        assessmentId: 'asm-1',
        title: 'Quiz 1',
        formId: 'form-abc-123',
        prefillEntryId: 'entry.999',
        lastSyncedAt: '2026-12-26T15:00:00.000Z',
      },
    ]);
  });
});
