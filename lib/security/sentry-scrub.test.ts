import { describe, expect, it } from 'vitest';
import { scrubSentryEvent } from './sentry-scrub';

describe('scrubSentryEvent', () => {
  it('removes user identity and request/breadcrumb payloads while retaining safe diagnostics', () => {
    const event = {
      user: { id: 'clerk-user-id', email: 'person@example.test' },
      contexts: { user: { id: 'clerk-user-id' }, runtime: { name: 'node' } },
      request: {
        url: '/api/users?email=person%40example.test',
        query_string: 'email=person%40example.test',
        cookies: 'session-cookie',
        headers: { authorization: 'bearer-value' },
        data: { message: 'private request body' },
      },
      extra: { profile: 'private' },
      tags: { accountId: 'private-id' },
      message: 'request included private input',
      breadcrumbs: [{ category: 'http', message: 'private URL', data: { body: 'private' }, level: 'info' }],
      exception: { values: [{ type: 'Error', value: 'private input', stacktrace: { frames: [] } }] },
      transaction: 'GET /api/users/[id]',
    };

    const scrubbed = scrubSentryEvent(event);

    expect(scrubbed).not.toBe(event);
    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.contexts).toEqual({ runtime: { name: 'node' } });
    expect(scrubbed.request).toBeUndefined();
    expect(scrubbed.extra).toBeUndefined();
    expect(scrubbed.tags).toBeUndefined();
    expect(scrubbed.message).toBeUndefined();
    expect(scrubbed.breadcrumbs).toEqual([{ category: 'http', level: 'info' }]);
    expect(scrubbed.exception).toEqual({
      values: [{ type: 'Error', stacktrace: { frames: [] } }],
    });
    expect(scrubbed.transaction).toBe('GET /api/users/[id]');
  });
});