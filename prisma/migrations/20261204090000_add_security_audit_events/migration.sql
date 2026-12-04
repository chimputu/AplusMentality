CREATE TABLE "SecurityAuditEvent" (
  "id" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "tenantId" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "requestId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SecurityAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SecurityAuditEvent_createdAt_idx" ON "SecurityAuditEvent"("createdAt");
CREATE INDEX "SecurityAuditEvent_actorId_createdAt_idx" ON "SecurityAuditEvent"("actorId", "createdAt");
CREATE INDEX "SecurityAuditEvent_tenantId_createdAt_idx" ON "SecurityAuditEvent"("tenantId", "createdAt");
CREATE INDEX "SecurityAuditEvent_entityType_entityId_createdAt_idx" ON "SecurityAuditEvent"("entityType", "entityId", "createdAt");
CREATE INDEX "SecurityAuditEvent_action_createdAt_idx" ON "SecurityAuditEvent"("action", "createdAt");
CREATE UNIQUE INDEX "SecurityAuditEvent_requestId_action_entityType_entityId_key"
  ON "SecurityAuditEvent"("requestId", "action", "entityType", "entityId");

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "SecurityAuditEvent" FROM PUBLIC;

CREATE OR REPLACE FUNCTION prevent_security_audit_event_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'SecurityAuditEvent rows are append-only';
  RETURN NULL;
END;
$$;

CREATE TRIGGER security_audit_event_no_update_delete
  BEFORE UPDATE OR DELETE ON "SecurityAuditEvent"
  FOR EACH ROW EXECUTE FUNCTION prevent_security_audit_event_mutation();

CREATE TRIGGER security_audit_event_no_truncate
  BEFORE TRUNCATE ON "SecurityAuditEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_security_audit_event_mutation();