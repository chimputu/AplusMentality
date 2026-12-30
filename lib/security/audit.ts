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
  | 'user.invitation.resent'
  | 'user.invitation.revoked'
  | 'user.invitation.accepted'
  | 'user.created_direct'
  | 'user.deactivated'
  | 'user.reactivated'
  | 'user.deleted'
  | 'university.created'
  | 'university.updated'
  | 'university.archived'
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
  | 'account.anonymized'
  | 'export.students'
  | 'export.tutors'
  | 'assessment.paper.uploaded'
  | 'assessment.paper.submitted'
  | 'assessment.paper.marked'
  | 'assessment.paper.released'
  | 'assessment.paper.released_mark_changed';

export type SecurityAuditEntityType =
  | 'user'
  | 'assignment'
  | 'assignment_submission'
  | 'assessment'
  | 'paper_submission'
  | 'tutor'
  | 'tutor_application'
  | 'institution_change'
  | 'organization_membership'
  | 'invitation'
  | 'university'
  | 'material'
  | 'material_file'
  | 'material_report'
  | 'material_category'
  | 'export';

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

export interface AuditLogInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
}

interface AuditLogTransaction {
  auditLog?: {
    create(args: {
      data: {
        actorId: string;
        action: string;
        targetType: string;
        targetId: string | null;
        metadata?: unknown;
      };
    }): Promise<unknown>;
  };
}

/**
 * Write a structured entry to the AuditLog table (actorId, action, targetType, targetId, metadata JSON, createdAt).
 */
export async function writeAuditLog(
  transaction: unknown,
  entry: AuditLogInput,
): Promise<void> {
  const tx = transaction as AuditLogTransaction;
  if (!tx.auditLog) return;
  await tx.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      ...(entry.metadata !== undefined && entry.metadata !== null ? { metadata: entry.metadata } : {}),
    },
  });
}