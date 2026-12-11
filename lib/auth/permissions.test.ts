import { describe, expect, it } from 'vitest';
import type { Role } from '@/generated/prisma/enums';
import {
  assertPermission,
  getDefaultDashboardForRole,
  hasPermission,
  PermissionError,
  type PermissionAction,
} from './permissions';
import {
  assertTenantScope,
  buildCourseResourceScopeWhere,
  buildCourseResourceScopeWhereFromUser,
  buildCourseScopeWhere,
  isResourceInFullScope,
  isResourceInFullScopeFromUser,
  TenantScopeError,
  type ScopeContext,
} from './scope';

const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'];

const MATRIX: Record<PermissionAction, Role[]> = {
  'analytics:read': ['SUPER_ADMIN', 'ADMIN'],
  'institution:create': ['SUPER_ADMIN'],
  'institution:verify': ['SUPER_ADMIN'],
  'institution:read': ['SUPER_ADMIN', 'ADMIN'],
  'institution:update': ['SUPER_ADMIN', 'ADMIN'],
  'admin:invite': ['SUPER_ADMIN'],
  'export:all_institutions': ['SUPER_ADMIN'],
  'export:all_users': ['SUPER_ADMIN'],
  'users:manage': ['SUPER_ADMIN', 'ADMIN'],
  'users:promote': ['SUPER_ADMIN', 'ADMIN'],
  'banners:manage': ['SUPER_ADMIN', 'ADMIN'],
  'announcements:manage': ['SUPER_ADMIN', 'ADMIN'],
  'tutors:manage': ['SUPER_ADMIN', 'ADMIN'],
  'tutor_applications:review': ['SUPER_ADMIN', 'ADMIN'],
  'uploads:manage': ['SUPER_ADMIN', 'ADMIN'],
  'programmes:manage': ['SUPER_ADMIN', 'ADMIN'],
  'change_requests:review': ['SUPER_ADMIN', 'ADMIN'],
  'assessments:manage': ['SUPER_ADMIN', 'ADMIN', 'LECTURER'],
  'assessments:take': ['STUDENT'],
  'questions:manage': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR'],
  'courses:manage': ['SUPER_ADMIN', 'ADMIN', 'LECTURER'],
  'courses:read': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'],
  'submissions:grade': ['SUPER_ADMIN', 'ADMIN', 'LECTURER'],
  'materials:moderate': ['SUPER_ADMIN', 'ADMIN'],
  'materials:upload': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'],
  'materials:read': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'],
  'dropdowns:staff': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR'],
  'tutor_requests:create': ['STUDENT'],
  'profile:update_self': ['SUPER_ADMIN', 'ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'],
  'system:health': ['SUPER_ADMIN', 'ADMIN'],
};

describe('Role permission matrix (Part A single source of truth)', () => {
  for (const [action, allowedRoles] of Object.entries(MATRIX) as Array<[PermissionAction, Role[]]>) {
    it(`enforces ${action} across all 5 roles`, () => {
      for (const role of ROLES) {
        const expected = allowedRoles.includes(role);
        expect(hasPermission(role, action)).toBe(expected);
        if (expected) {
          expect(() => assertPermission({ role }, action)).not.toThrow();
        } else {
          expect(() => assertPermission({ role }, action)).toThrow(PermissionError);
        }
      }
    });
  }

  it('maps each role to its dedicated default dashboard', () => {
    expect(getDefaultDashboardForRole('SUPER_ADMIN')).toBe('/admin');
    expect(getDefaultDashboardForRole('ADMIN')).toBe('/admin');
    expect(getDefaultDashboardForRole('LECTURER')).toBe('/lecturer');
    expect(getDefaultDashboardForRole('TUTOR')).toBe('/tutor');
    expect(getDefaultDashboardForRole('STUDENT')).toBe('/student');
  });
});

describe('assertTenantScope & fail-closed null institutionId (Part A)', () => {
  const nonSuperRoles: Role[] = ['ADMIN', 'LECTURER', 'TUTOR', 'STUDENT'];

  it('allows SUPER_ADMIN across any institution including null', () => {
    expect(assertTenantScope({ role: 'SUPER_ADMIN', institutionId: null }, 'inst-a')).toBe('inst-a');
    expect(assertTenantScope({ role: 'SUPER_ADMIN', institutionId: null }, 'inst-b')).toBe('inst-b');
    expect(assertTenantScope({ role: 'SUPER_ADMIN', institutionId: null })).toBeNull();
  });

  for (const role of nonSuperRoles) {
    it(`${role}: allows own institution, blocks other institution, and fails closed on null institutionId`, () => {
      expect(assertTenantScope({ role, institutionId: 'inst-a' }, 'inst-a')).toBe('inst-a');
      expect(() => assertTenantScope({ role, institutionId: 'inst-a' }, 'inst-b')).toThrow(TenantScopeError);
      expect(() => assertTenantScope({ role, institutionId: null }, 'inst-a')).toThrow(TenantScopeError);
      expect(() => assertTenantScope({ role, institutionId: null })).toThrow(TenantScopeError);

      const nullScope: ScopeContext = {
        userId: 'u1',
        role,
        institutionId: null,
        year: 1,
        period: 'semester-1',
        mode: role === 'ADMIN' ? 'ADMIN' : 'OWN',
        readOnly: false,
      };
      expect(buildCourseScopeWhere(nullScope)).toEqual({ id: { in: [] } });
      expect(buildCourseResourceScopeWhere(nullScope)).toEqual({
        course: { programme: { institutionId: { in: [] } } },
      });
      expect(buildCourseResourceScopeWhereFromUser({ role, institutionId: null })).toEqual({
        course: { programme: { institutionId: { in: [] } } },
      });
      expect(isResourceInFullScope(nullScope, { programme: { institutionId: 'inst-a' }, year: 1, period: 'semester-1' })).toBe(false);
      expect(isResourceInFullScopeFromUser({ role, institutionId: null }, { programme: { institutionId: 'inst-a' } })).toBe(false);
    });
  }
});
