-- =============================================================================
-- Read-Only Preflight Checks (Part A Role Model & Tenant Isolation)
-- Safe to run against local or staging/production copies (SELECT only).
-- =============================================================================

-- 1. ADMIN / LECTURER / TUTOR users with NULL institutionId
--    Under Part A fail-closed tenant scoping, these accounts will be denied
--    tenant-scoped operations until assigned an institution.
SELECT
  id,
  "clerkId",
  email,
  role,
  onboarded,
  "createdAt"
FROM "User"
WHERE role IN ('ADMIN', 'LECTURER', 'TUTOR')
  AND "institutionId" IS NULL
ORDER BY role, "createdAt" DESC;

-- 2. Active SUPER_ADMIN existence check
--    At least one active, non-deleted SUPER_ADMIN must exist before enforcing
--    SUPER_ADMIN-only actions (institution verify, inviteAdmin, global exports).
SELECT
  COUNT(*)::int AS super_admin_count
FROM "User"
WHERE role = 'SUPER_ADMIN'
  AND "clerkId" NOT LIKE 'deleted_%';

SELECT
  id,
  "clerkId",
  email,
  name,
  "institutionId",
  "clerkOrgId",
  "createdAt"
FROM "User"
WHERE role = 'SUPER_ADMIN'
  AND "clerkId" NOT LIKE 'deleted_%'
ORDER BY "createdAt" ASC;

-- 3. Users with missing, placeholder, malformed, or duplicate emails
--    Note: Clerk's email verification flag (verification.status = 'verified')
--    lives in Clerk — cross-check non-deleted users against Clerk Backend API.
SELECT
  id,
  "clerkId",
  email,
  role,
  onboarded
FROM "User"
WHERE "clerkId" NOT LIKE 'deleted_%'
  AND (
    email IS NULL
    OR trim(email) = ''
    OR email NOT LIKE '%_@__%.__%'
    OR email LIKE 'user_%'
  )
ORDER BY role, "createdAt" DESC;

SELECT
  lower(trim(email)) AS normalized_email,
  COUNT(*)::int AS account_count,
  array_agg(role ORDER BY "createdAt") AS roles
FROM "User"
WHERE "clerkId" NOT LIKE 'deleted_%'
GROUP BY lower(trim(email))
HAVING COUNT(*) > 1;

-- 4. SUPER_ADMIN student institution-transfer readiness
--    Verifies active institutions available as transfer targets, pending
--    institution change requests, and checks for orphaned student institutionIds.
SELECT
  id,
  name,
  "shortName",
  slug,
  "isActive",
  "isVerified",
  ("clerkOrgId" IS NOT NULL) AS has_clerk_org
FROM "Institution"
WHERE "isActive" = true
ORDER BY name ASC;

SELECT
  status,
  COUNT(*)::int AS request_count
FROM "InstitutionChangeRequest"
GROUP BY status
ORDER BY status;

SELECT
  u.id,
  u.email,
  u.role,
  u."institutionId"
FROM "User" u
LEFT JOIN "Institution" i ON i.id = u."institutionId"
WHERE u."institutionId" IS NOT NULL
  AND i.id IS NULL;
