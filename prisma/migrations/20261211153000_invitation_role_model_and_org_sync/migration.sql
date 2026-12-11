-- Stage 2: Invitation-based role model, University <-> Clerk Organization sync markers, AuditLog, and role-institution CHECK constraints
-- NOTE: No data-fixing UPDATE statements are included in this migration (safe for production).
-- User_role_institution_check is added as NOT VALID so it enforces new writes immediately;
-- existing production rows are validated separately via docs/PRODUCTION_RUNBOOK.md after preflight verification.

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- AlterTable: User identity & order-tolerant sync columns
ALTER TABLE "User"
  ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "banned" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "locked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3);

-- AlterTable: Institution (University) soft-archive & order-tolerant sync columns
ALTER TABLE "Institution"
  ADD COLUMN "archivedAt" TIMESTAMP(3),
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3);

-- Ensure Institution.clerkOrgId unique index exists (idempotent if already present from init)
CREATE UNIQUE INDEX IF NOT EXISTS "Institution_clerkOrgId_key" ON "Institution"("clerkOrgId");

-- CreateIndex
CREATE INDEX "Institution_archivedAt_idx" ON "Institution"("archivedAt");

-- CreateTable: AuditLog
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Invitation
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "clerkInvitationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "institutionId" TEXT,
    "invitedById" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Invitation_role_institution_check" CHECK (
      ("role" = 'SUPER_ADMIN' AND "institutionId" IS NULL)
      OR ("role" <> 'SUPER_ADMIN' AND "institutionId" IS NOT NULL)
    )
);

-- CreateIndex: AuditLog
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
CREATE INDEX "AuditLog_targetType_targetId_createdAt_idx" ON "AuditLog"("targetType", "targetId", "createdAt");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex: Invitation
CREATE UNIQUE INDEX "Invitation_clerkInvitationId_key" ON "Invitation"("clerkInvitationId");
CREATE INDEX "Invitation_email_status_idx" ON "Invitation"("email", "status");
CREATE INDEX "Invitation_institutionId_status_idx" ON "Invitation"("institutionId", "status");
CREATE INDEX "Invitation_invitedById_idx" ON "Invitation"("invitedById");

-- AddForeignKey: Invitation
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddCheckConstraint: User (NOT VALID — enforces all new writes; validated after preflight in docs/PRODUCTION_RUNBOOK.md)
ALTER TABLE "User"
  ADD CONSTRAINT "User_role_institution_check"
  CHECK (
    ("role" = 'SUPER_ADMIN' AND "institutionId" IS NULL)
    OR ("role" IN ('ADMIN', 'LECTURER', 'TUTOR') AND "institutionId" IS NOT NULL)
    OR ("role" = 'STUDENT' AND ("institutionId" IS NOT NULL OR "onboarded" = false))
  ) NOT VALID;
