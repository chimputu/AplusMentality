import { describe, expect, it } from 'vitest';
import { buildMaterialVisibilityWhere } from './visibility';

function serializeWhere(where: unknown): string {
  return JSON.stringify(where);
}

describe('material visibility scopes', () => {
  it('limits anonymous readers to published, clean public materials', () => {
    const where = buildMaterialVisibilityWhere(null);
    const serialized = serializeWhere(where);

    expect(serialized).toContain('"status":"PUBLISHED"');
    expect(serialized).toContain('"visibility":"PUBLIC"');
    expect(serialized).toContain('"fileState":"CLEAN"');
    expect(serialized).not.toContain('PRIVATE');
  });

  it('binds course and selected-student visibility to the current learner and institution', () => {
    const where = buildMaterialVisibilityWhere({
      id: 'database-user-a',
      clerkId: 'clerk-student-a',
      role: 'STUDENT',
      institutionId: 'institution-a',
    } as never);
    const serialized = serializeWhere(where);

    expect(serialized).toContain('"userId":"clerk-student-a"');
    expect(serialized).toContain('"studentId":"clerk-student-a"');
    expect(serialized).toContain('"institutionId":"institution-a"');
    expect(serialized).not.toContain('clerk-student-b');
  });

  it('does not let a student from another institution match institution A materials', () => {
    const where = buildMaterialVisibilityWhere({
      id: 'database-user-b',
      clerkId: 'clerk-student-b',
      role: 'STUDENT',
      institutionId: 'institution-b',
    } as never);
    const serialized = serializeWhere(where);

    expect(serialized).toContain('"institutionId":"institution-b"');
    expect(serialized).toContain('"userId":"clerk-student-b"');
    expect(serialized).not.toContain('institution-a');
    expect(serialized).not.toContain('clerk-student-a');
  });

  it('fails closed to public scope for an institution admin without an institution', () => {
    const where = buildMaterialVisibilityWhere({
      id: 'database-admin',
      clerkId: 'clerk-admin',
      role: 'ADMIN',
      institutionId: null,
    } as never);
    const serialized = serializeWhere(where);

    expect(serialized).toContain('"visibility":"PUBLIC"');
    expect(serialized).not.toContain('institution-a');
    expect(serialized).not.toContain('"visibility":"PRIVATE"');
  });
});