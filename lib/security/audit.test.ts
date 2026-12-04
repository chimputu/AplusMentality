import { describe, expect, it, vi } from 'vitest';
import { writeSecurityAuditEvent } from './audit';

describe('writeSecurityAuditEvent', () => {
  it('stores only the approved audit identifiers and action fields', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 });

    await writeSecurityAuditEvent(
      { securityAuditEvent: { createMany } } as never,
      {
        actorId: 'admin-database-user-id',
        tenantId: 'institution-id',
        action: 'user.role.changed',
        entityType: 'user',
        entityId: 'database-user-id',
        requestId: '77d1d6b7-9947-4a2d-a350-1b9ed214be71',
      },
    );

    expect(createMany).toHaveBeenCalledWith({
      data: [{
        actorId: 'admin-database-user-id',
        tenantId: 'institution-id',
        action: 'user.role.changed',
        entityType: 'user',
        entityId: 'database-user-id',
        requestId: '77d1d6b7-9947-4a2d-a350-1b9ed214be71',
      }],
      skipDuplicates: true,
    });
  });

  it('replaces an untrusted request ID with a generated correlation ID', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 });

    await writeSecurityAuditEvent(
      { securityAuditEvent: { createMany } } as never,
      {
        actorId: 'clerk-admin-id',
        action: 'assignment.deleted',
        entityType: 'assignment',
        entityId: 'assignment-id',
        requestId: 'sensitive value that should not be stored',
      },
    );

    const { requestId } = createMany.mock.calls[0][0].data[0];
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/i);
  });
});