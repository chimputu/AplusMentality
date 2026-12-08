import { describe, expect, it } from 'vitest';
import { buildMaterialModerationWhere, resolveMaterialModerationScope } from './moderation-scope';

describe('buildMaterialModerationWhere', () => {
  it('limits lecturers to their own institution and created courses', () => {
    expect(buildMaterialModerationWhere({ role: 'LECTURER', clerkId: 'clerk-lecturer-a', institutionId: 'institution-a' })).toEqual({
      institutionId: 'institution-a',
      course: { is: { createdBy: 'clerk-lecturer-a' } },
    });
  });

  it('fails closed for admins without an institution', () => {
    expect(buildMaterialModerationWhere({ role: 'ADMIN', clerkId: 'clerk-admin', institutionId: null })).toEqual({ id: { in: [] } });
  });

  it('requires an explicit Super Admin scope and supports explicit tenant isolation', () => {
    const superAdmin = { role: 'SUPER_ADMIN', clerkId: 'clerk-super', institutionId: null };
    expect(buildMaterialModerationWhere(superAdmin)).toEqual({ id: { in: [] } });
    expect(buildMaterialModerationWhere(superAdmin, 'global')).toEqual({});
    expect(buildMaterialModerationWhere(superAdmin, 'institution', 'institution-b')).toEqual({ institutionId: 'institution-b' });
    expect(resolveMaterialModerationScope(superAdmin, 'global')).toEqual({ scope: 'global' });
    expect(resolveMaterialModerationScope(superAdmin, 'institution', 'institution-b')).toEqual({ scope: 'institution', institutionId: 'institution-b' });
    expect(resolveMaterialModerationScope(superAdmin, 'global', 'institution-b')).toBeNull();
  });

  it('does not accept user-selected scope overrides for institution admins', () => {
    expect(resolveMaterialModerationScope({ role: 'ADMIN', clerkId: 'clerk-admin', institutionId: 'institution-a' })).toEqual({});
    expect(resolveMaterialModerationScope({ role: 'ADMIN', clerkId: 'clerk-admin', institutionId: 'institution-a' }, 'global')).toBeNull();
  });
});