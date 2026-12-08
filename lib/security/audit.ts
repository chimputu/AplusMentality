import { randomUUID } from 'node:crypto';

export type SecurityAuditAction =
  | 'user.role.changed'
  | 'user.profile.updated'
  | 'user.academic_profile.changed'
  | 'user.institution.joined'
  | 'user.onboarding.completed'
  | 'user.organization_membership.created'
  | 'user.organization_membership.updated'
  | 'user.organization_membership.revoked'
  | 'user.invitation.sent'
  | 'user.deactivated'
  | 'user.reactivated'
  | 'user.deleted'
  | 'institution_change.approved'
  | 'institution_change.rejected'
  | 'institution_change.requested'
  | 'assignment.created'
  | 'assignment.updated'
  | 'assignment.deleted'
  | 'assignment.submission.graded'
  | 'tutor.created'
  | 'tutor.updated'
  | 'tutor.status.enabled'
  | 'tutor.status.disabled'
  | 'tutor.verification.enabled'
  | 'tutor.verification.disabled'
  | 'tutor.deleted'
  | 'tutor.application.approved'
  | 'tutor.application.rejected'
  | 'tutor.application.info_requested'
  | 'material.upload.created'
  | 'material.upload.completed'
  | 'material.upload.aborted'
  | 'material.scan.completed'
  | 'material.approved'
  | 'material.rejected'
  | 'material.unpublished'
  | 'material.visibility.changed'
  | 'material.deleted'
  | 'material.report.created'
  | 'material.report.reviewed'
  | 'material.category.created'
  | 'material.category.deleted'
  | 'account.anonymized';

export type SecurityAuditEntityType =
  | 'user'
  | 'assignment'
  | 'assignment_submission'
  | 'tutor'
  | 'tutor_application'
  | 'institution_change'
  | 'organization_membership'
  | 'invitation'
  | 'material'
  | 'material_file'
  | 'material_report'
  | 'material_category';

interface AuditTransaction {
  securityAuditEvent: {
    createMany(args: {
      data: AuditRecord[];
      skipDuplicates: true;
    }): Promise<unknown>;
  };
}

interface AuditRecord {
  actorId: string;
  tenantId: string | null;
  action: SecurityAuditAction;
  entityType: SecurityAuditEntityType;
  entityId: string | null;
  requestId: string;
}

interface SecurityAuditEventInput {
  actorId: string;
  tenantId?: string | null;
  action: SecurityAuditAction;
  entityType: SecurityAuditEntityType;
  entityId?: string | null;
  requestId?: string | null;
}

export async function writeSecurityAuditEvent(
  transaction: unknown,
  event: SecurityAuditEventInput,
): Promise<void> {
  const requestId = event.requestId && /^[a-zA-Z0-9._:-]{1,64}$/.test(event.requestId)
    ? event.requestId
    : randomUUID();

  const auditTransaction = transaction as AuditTransaction;
  await auditTransaction.securityAuditEvent.createMany({
    data: [{
      actorId: event.actorId,
      tenantId: event.tenantId ?? null,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId ?? null,
      requestId,
    }],
    skipDuplicates: true,
  });
}