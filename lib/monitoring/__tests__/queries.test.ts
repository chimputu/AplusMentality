import { describe, expect, it } from 'vitest';
import {
  assertCanViewMonitoredUser,
  buildActivityLogsCsv,
  buildLogScopeWhere,
  buildUserScopeWhere,
  normalizeRoleParam,
  MonitoringScopeError,
  MonitoringValidationError,
  type MonitoringActor,
} from '../queries';
import { parseUserAgent } from '../user-agent';

const superAdmin: MonitoringActor = { id: 'sa-1', role: 'SUPER_ADMIN', institutionId: null };
const uniAdminA: MonitoringActor = { id: 'ua-1', role: 'ADMIN', institutionId: 'uni-a' };
const uniAdminNoInstitution: MonitoringActor = { id: 'ua-2', role: 'ADMIN', institutionId: null };
const student: MonitoringActor = { id: 'st-1', role: 'STUDENT', institutionId: 'uni-a' };

describe('normalizeRoleParam', () => {
  it('maps UNIVERSITY_ADMIN alias to ADMIN', () => {
    expect(normalizeRoleParam('UNIVERSITY_ADMIN')).toBe('ADMIN');
    expect(normalizeRoleParam('admin')).toBe('ADMIN');
    expect(normalizeRoleParam('STUDENT')).toBe('STUDENT');
    expect(normalizeRoleParam('NOPE')).toBeNull();
    expect(normalizeRoleParam(null)).toBeNull();
  });
});

describe('buildLogScopeWhere', () => {
  it('SUPER_ADMIN: unscoped by default, optional university/role filters apply', () => {
    expect(buildLogScopeWhere(superAdmin)).toEqual({});
    expect(
      buildLogScopeWhere(superAdmin, { universityId: 'uni-b', role: 'UNIVERSITY_ADMIN' }),
    ).toEqual({ universityId: 'uni-b', userRole: 'ADMIN' });
  });

  it('University ADMIN: hard-locks to own institution + subordinate roles', () => {
    expect(buildLogScopeWhere(uniAdminA)).toEqual({
      universityId: 'uni-a',
      userRole: { in: ['LECTURER', 'TUTOR', 'STUDENT'] },
    });
    expect(buildLogScopeWhere(uniAdminA, { role: 'TUTOR' })).toEqual({
      universityId: 'uni-a',
      userRole: 'TUTOR',
    });
  });

  it('University ADMIN: cross-university filter is rejected 403', () => {
    expect(() => buildLogScopeWhere(uniAdminA, { universityId: 'uni-b' })).toThrow(
      MonitoringScopeError,
    );
  });

  it('University ADMIN: SUPER_ADMIN/ADMIN role filters are rejected 403', () => {
    expect(() => buildLogScopeWhere(uniAdminA, { role: 'SUPER_ADMIN' })).toThrow(
      MonitoringScopeError,
    );
    expect(() => buildLogScopeWhere(uniAdminA, { role: 'UNIVERSITY_ADMIN' })).toThrow(
      MonitoringScopeError,
    );
  });

  it('University ADMIN without institution fails closed (403)', () => {
    expect(() => buildLogScopeWhere(uniAdminNoInstitution)).toThrow(MonitoringScopeError);
  });

  it('non-admin roles are forbidden', () => {
    expect(() => buildLogScopeWhere(student)).toThrow(MonitoringScopeError);
  });

  it('unknown category/status/role and bad dates are 400s', () => {
    expect(() => buildLogScopeWhere(superAdmin, { category: 'WHAT' })).toThrow(
      MonitoringValidationError,
    );
    expect(() => buildLogScopeWhere(superAdmin, { status: 'MEH' })).toThrow(
      MonitoringValidationError,
    );
    expect(() => buildLogScopeWhere(superAdmin, { role: 'WIZARD' })).toThrow(
      MonitoringValidationError,
    );
    expect(() => buildLogScopeWhere(superAdmin, { from: 'not-a-date' })).toThrow(
      MonitoringValidationError,
    );
    expect(() =>
      buildLogScopeWhere(superAdmin, { from: '2026-02-01', to: '2026-01-01' }),
    ).toThrow(MonitoringValidationError);
  });

  it('search composes an OR over action/ip/location/user', () => {
    const where = buildLogScopeWhere(superAdmin, { search: '  kitwe ' });
    expect(where.OR).toHaveLength(4);
    expect(where.universityId).toBeUndefined();
  });
});

describe('buildUserScopeWhere', () => {
  it('University ADMIN directory is own institution + subordinates only', () => {
    expect(buildUserScopeWhere(uniAdminA)).toEqual({
      institutionId: 'uni-a',
      role: { in: ['LECTURER', 'TUTOR', 'STUDENT'] },
    });
    expect(() => buildUserScopeWhere(uniAdminA, { universityId: 'uni-b' })).toThrow(
      MonitoringScopeError,
    );
    expect(() => buildUserScopeWhere(uniAdminA, { role: 'ADMIN' })).toThrow(MonitoringScopeError);
  });

  it('SUPER_ADMIN directory is unscoped unless filtered', () => {
    expect(buildUserScopeWhere(superAdmin)).toEqual({});
    expect(buildUserScopeWhere(superAdmin, { role: 'ADMIN' })).toEqual({ role: 'ADMIN' });
  });
});

describe('assertCanViewMonitoredUser', () => {
  const ownStudent = { id: 'u1', role: 'STUDENT' as const, institutionId: 'uni-a' };
  const otherStudent = { id: 'u2', role: 'STUDENT' as const, institutionId: 'uni-b' };
  const superAdminUser = { id: 'sa', role: 'SUPER_ADMIN' as const, institutionId: null };
  const peerAdmin = { id: 'ua', role: 'ADMIN' as const, institutionId: 'uni-a' };

  it('SUPER_ADMIN can view anyone', () => {
    expect(() => assertCanViewMonitoredUser(superAdmin, ownStudent)).not.toThrow();
    expect(() => assertCanViewMonitoredUser(superAdmin, superAdminUser)).not.toThrow();
  });

  it('University ADMIN can view only own-institution subordinates', () => {
    expect(() => assertCanViewMonitoredUser(uniAdminA, ownStudent)).not.toThrow();
    expect(() => assertCanViewMonitoredUser(uniAdminA, otherStudent)).toThrow(MonitoringScopeError);
    expect(() => assertCanViewMonitoredUser(uniAdminA, superAdminUser)).toThrow(MonitoringScopeError);
    expect(() => assertCanViewMonitoredUser(uniAdminA, peerAdmin)).toThrow(MonitoringScopeError);
  });

  it('non-admins cannot view anyone', () => {
    expect(() => assertCanViewMonitoredUser(student, ownStudent)).toThrow(MonitoringScopeError);
  });
});

describe('parseUserAgent', () => {
  it('parses common browser/OS combinations', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
      ),
    ).toBe('Chrome on Windows');
    expect(
      parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Safari/604'),
    ).toBe('Safari on iOS');
    expect(parseUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0')).toBe(
      'Firefox on Linux',
    );
    expect(parseUserAgent(null)).toBe('Unknown device');
  });
});

describe('buildActivityLogsCsv', () => {
  it('escapes commas/quotes and includes parsed device', () => {
    const csv = buildActivityLogsCsv([
      {
        createdAt: new Date('2026-12-12T10:00:00Z'),
        user: { name: 'Doe, Jane', email: 'jane@example.com', role: 'STUDENT' },
        university: { name: 'University of Zambia' },
        userRole: 'STUDENT',
        category: 'AUTH_LOGIN',
        action: 'Signed in "successfully"',
        status: 'SUCCESS',
        ipAddress: '1.2.3.4',
        location: 'Kitwe, ZM',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0',
        resourceType: null,
        resourceId: null,
      } as never,
    ]);
    const [header, line] = csv.split('\n');
    expect(header).toContain('Timestamp');
    expect(line).toContain('"Doe, Jane"');
    expect(line).toContain('"Signed in ""successfully"""');
    expect(line).toContain('Chrome on Windows');
  });
});
