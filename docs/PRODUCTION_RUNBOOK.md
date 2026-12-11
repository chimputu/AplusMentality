# Production Rollout Runbook (Stage 2: Invitation Role Model & Org Sync)

This runbook documents the exact order of operations for rolling out the Stage 2 schema migration, `CHECK` constraint validation, and initial `SUPER_ADMIN` bootstrap against Production.

> **DO NOT** run any step below against Production until you have backed up the production database and verified the Clerk key migration plan ([docs/CLERK_PROD_MIGRATION.md](./CLERK_PROD_MIGRATION.md)).

## Order of Production Operations

### Step 1: Take a full PostgreSQL backup
Take a snapshot / logical dump (`pg_dump`) of the production database before running any SQL or migration.

### Step 2: Run read-only preflight checks
Run [scripts/preflight-checks.sql](../scripts/preflight-checks.sql) against the production database (read-only):

```bash
psql "$PROD_DATABASE_URL" -f scripts/preflight-checks.sql
```

Inspect every row returned for:
1. `ADMIN`, `LECTURER`, or `TUTOR` users with `institutionId IS NULL`.
2. `SUPER_ADMIN` users with `institutionId IS NOT NULL`.
3. Onboarded `STUDENT` users (`onboarded = true`) with `institutionId IS NULL`.
4. Existence of at least one active `SUPER_ADMIN`.
5. Users with unverified or placeholder (`@account.invalid`) email addresses.

### Step 3: Deploy the Prisma migration (`NOT VALID` constraint)
Deploy `prisma/migrations/20261211153000_invitation_role_model_and_org_sync/migration.sql` using:

```bash
npx prisma migrate deploy
```

Why this is safe on Production:
- The migration contains **zero** data-fixing `UPDATE` statements.
- `User_role_institution_check` is added as **`NOT VALID`**, so PostgreSQL immediately enforces the invariant on all **new** `INSERT` and `UPDATE` statements without failing if legacy rows still need cleanup.
- `Invitation_role_institution_check` is enforced immediately on the brand-new `Invitation` table.

### Step 4: Clean up any legacy rows found in Step 2
Resolve every preflight violation manually in a reviewed transaction before validating the constraint:
- Clear `institutionId = NULL` (and `clerkOrgId = NULL, clerkOrgRole = NULL`) on every `SUPER_ADMIN` row.
- Assign a valid `institutionId` to every active `ADMIN`, `LECTURER`, `TUTOR`, and onboarded `STUDENT` row (or deactivate/set `onboarded = false` for unverified legacy students).

Verify zero remaining violations:

```sql
SELECT id, "clerkId", email, role, "institutionId", onboarded
FROM "User"
WHERE NOT (
  ("role" = 'SUPER_ADMIN' AND "institutionId" IS NULL)
  OR ("role" IN ('ADMIN', 'LECTURER', 'TUTOR') AND "institutionId" IS NOT NULL)
  OR ("role" = 'STUDENT' AND ("institutionId" IS NOT NULL OR "onboarded" = false))
);
```

This query MUST return `0` rows before Step 5.

### Step 5: Validate the `User_role_institution_check` constraint (SEPARATE step)
Once Step 4 returns `0` rows, run `VALIDATE CONSTRAINT` as a separate operation (`SHARE UPDATE EXCLUSIVE` lock — does not block reads or normal writes):

```sql
ALTER TABLE "User" VALIDATE CONSTRAINT "User_role_institution_check";
```

Confirm validation succeeded:

```sql
SELECT conname, convalidated
FROM pg_constraint
WHERE conname IN ('User_role_institution_check', 'Invitation_role_institution_check');
```

Both constraints should report `convalidated = t`.

### Step 6: Configure Production Clerk Webhooks
In the Clerk **Production** instance, verify the webhook endpoint points to `https://<prod-domain>/api/webhooks/clerk`, `CLERK_WEBHOOK_SECRET` is set in Vercel Production env vars, and these events are subscribed:
- `user.created`, `user.updated`, `user.deleted`
- `organization.created`, `organization.updated`, `organization.deleted`
- `organizationMembership.created`, `organizationMembership.updated`, `organizationMembership.deleted`

### Step 7: Bootstrap the initial Production `SUPER_ADMIN` (manual, dry-run first)
Never grant `SUPER_ADMIN` via an env var or email match. Always run `scripts/bootstrap-super-admin.ts` by hand with the explicit Clerk user ID:

1. **Dry run first** (prints target DB host and proposed change without writing):
   ```bash
   npx tsx scripts/bootstrap-super-admin.ts user_<PRODUCTION_CLERK_USER_ID> --allow-production
   ```
2. **Confirm the printed DB host and Clerk key mode**, then apply:
   ```bash
   npx tsx scripts/bootstrap-super-admin.ts user_<PRODUCTION_CLERK_USER_ID> --confirm --allow-production
   ```

### Step 8: Post-deploy smoke verification
- Sign in as the bootstrapped `SUPER_ADMIN` and confirm `/admin/users` loads with `institutionId = null` and no Clerk organization required.
- Send a test invitation (`ADMIN` or `LECTURER`) for a university, verify the `Invitation` row is `PENDING`, confirm `AuditLog` recorded `invitation.created`, and test **Revoke**.
- Confirm creating or renaming a university updates Clerk first and syncs via webhook without looping.
