# Clerk Production Cutover & Data Migration Plan

> **Status:** Planning document only — **DO NOT EXECUTE** without explicit maintenance-window approval and verified backups.
> **Created:** 2026-12-11
> **Target Production Host:** `https://aplus-mentality.vercel.app` (Vercel project `aplusmentality` / `prj_dK5U2LUm3MbGb6Td61TjGXL2AOeU`)
> **Clerk Application:** `A+ Mentality` (`app_3GOp1QvSZSVqO8cjxwT54dvXDqN`)
> - **Current (Development instance running in Prod):** `ins_3GOp1PsbkrPLRUl30Q1HOiX2ado` (`pk_test_...`, orgs include `org_3LR3LJJWc9XEmqzGaBvbDqQqMbj` UNZA and `org_3LEHmvVKcBcLT6VxU9qpeZuM022` Mulungushi University)
> - **Target (Production instance):** `ins_3KXovzwbtXWQgbRn5l0TOlae082` (`pk_live_...`, currently misconfigured on `aplusmentality.vercel.app` without hyphen and containing 1 test org `org_3KuVI1Rn1RtgoFcxTGS4a5aYAtU` `"op"`)

---

## 1. Why This Migration Is High-Impact (Schema & Data Impact Analysis)

Moving from a Clerk Development instance to a Clerk Production instance changes **both** user IDs (`user_...`) and organization IDs (`org_...`) unless users are migrated via Clerk's migration API or explicitly remapped in PostgreSQL.

### 1.1 Tables Directly Storing Clerk IDs

| Table | Column(s) | Uniqueness / Constraints | Impact |
|---|---|---|---|
| `User` | `clerkId` | `@unique` | **CRITICAL.** Referenced as the foreign-key target by **26 relations across 23 tables** (see §1.2). If a user signs in on Production with a new `user_...` ID without remapping, webhook `user.created` creates a duplicate row or fails on unique `email`/`username`, and all existing academic records stay attached to the old `clerkId`. |
| `User` | `clerkOrgId`, `clerkOrgRole` | Indexed (`@@index([clerkOrgId])`) | Must be remapped from Dev `org_...` IDs to Prod `org_...` IDs (or cleared and re-synced via Clerk org memberships). |
| `University` | `clerkOrgId`, `clerkOrgSlug` | `clerkOrgId @unique` | **CRITICAL.** `getOrgScope()` resolves every tenant via `prisma.university.findUnique({ where: { clerkOrgId: orgId } })`. Unmapped orgs immediately cause 500 errors (`Institution not found for Clerk org ...`). |
| `OrganizationMembership` | `clerkOrgId`, `clerkOrgSlug`, `role`, `status` | `@@unique([userId, clerkOrgId])` | Old Dev `clerkOrgId` rows become stale and must be remapped or revoked & replaced with Prod org memberships. |

### 1.2 All 26 Foreign-Key Relations Referencing `User.clerkId`

From `prisma/schema.prisma`, these child tables store `User.clerkId` directly as a foreign key (NOT `User.id`):

1. `Announcement.authorId`
2. `Video.uploadedBy`
3. `Course.createdBy`
4. `LectureSlide.createdBy`
5. `Quiz.createdBy`
6. `QuizSubmission.userId`
7. `Test.createdBy`
8. `TestSubmission.userId`
9. `Assignment.createdBy`
10. `AssignmentSubmission.userId`
11. `Enrollment.userId`
12. `LessonCompletion.userId`
13. `PastPaper.creator` (`createdBy`)
14. `Notification.userId`
15. `NotificationSeen.userId`
16. `SavedBook.userId`
17. `Assessment.createdBy`
18. `AssessmentAttempt.userId`
19. `FormResponse.userId`
20. `Material.uploaderId` (`onDelete: SetNull`)
21. `Material.reviewedById` (`onDelete: SetNull`)
22. `MaterialFile.createdById`
23. `MaterialSelectedStudent.studentId`
24. `MaterialReport.reporterId`
25. `MaterialReport.reviewerId` (`onDelete: SetNull`)
26. `MaterialBookmark.userId` & `MaterialProgress.userId`

> **Verify `ON UPDATE CASCADE` before touching `User.clerkId`!** Check PostgreSQL FK constraints (`information_schema.referential_constraints`) first. Prisma's PostgreSQL default is `ON UPDATE CASCADE`, which allows updating `User.clerkId` in place inside a single transaction so all 26 child columns cascade automatically. If any FK is `NO ACTION` / `RESTRICT`, alter the constraint or remap child columns explicitly inside the same transaction.

### 1.3 Sessions & Active Users
- Switching Clerk keys invalidates all active Dev sessions immediately. Every signed-in user will be signed out and prompted to sign in again on the Production Clerk instance.
- If password hashes are migrated via Clerk's Backend API (`POST /v1/users` with `password_digest` + `password_hasher`, or Clerk's official Dev-to-Prod export/import), existing users keep their passwords. If not exported with password digests, users must use email OTP (`email_code`) or password reset on first Production login.

---

## 2. Mandatory Backups (Must Be Completed & Verified First)

Do **not** change any Clerk setting, database row, or Vercel env var until all four backups are stored safely and verified readable:

1. **Full Production PostgreSQL Backup**
   - Create a point-in-time snapshot in the database host console **AND** take a logical dump:
     ```bash
     pg_dump "$PROD_DATABASE_URL" --format=custom --no-owner --no-acl -f "backup_prod_$(date +%Y%m%d_%H%M%S).dump"
     ```
   - Verify the dump restores cleanly into a scratch/staging database and confirm row counts for `User`, `University`, `OrganizationMembership`, `Course`, `AssessmentAttempt`, and `Material`.
2. **Clerk Development Instance Export**
   - Export all users (IDs, emails, verified status, usernames, names, `public_metadata`, password digests if supported via Clerk Dashboard export) from `ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`.
   - Export all organizations (`id`, `name`, `slug`) and every organization membership (`user_id`, `organization_id`, `role`).
   - Save the resulting JSON/CSV mapping files offline (encrypted, never committed to git).
3. **Current Vercel Environment Variable Snapshot**
   - Record all current Production and Preview env var names, targets, and values in a password manager / encrypted vault so every key (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `DATABASE_URL`, etc.) can be restored verbatim within 2 minutes.
4. **Current Clerk Production & Webhook State**
   - Screenshot/export current Clerk Production instance settings (`ins_3KXovzwbtXWQgbRn5l0TOlae082`) and existing webhook endpoints before modifying them.

---

## 3. Pre-Cutover Preparation (Zero Downtime)

Complete all steps below **before** changing any Production Vercel env var:

### Step 1 — Fix the Clerk Production Domain Mismatch
- In Clerk Dashboard (`A+ Mentality` -> **Production** -> **Domains**):
  - Current domain is `aplusmentality.vercel.app` (missing hyphen) with `proxy_url = https://aplusmentality.vercel.app/__clerk`.
  - **Recommended:** Attach a custom domain (e.g., `aplusmentality.com` or `app.aplusmentality.com`) to both Vercel and Clerk Production (`clerk.<custom-domain>` CNAME -> `frontend-api.clerk.services`), **OR** if staying on `vercel.app`, update Clerk Production's domain and proxy URL to **`aplus-mentality.vercel.app`** (`https://aplus-mentality.vercel.app/__clerk`) and plan to set `NEXT_PUBLIC_CLERK_PROXY_URL=https://aplus-mentality.vercel.app/__clerk` on Vercel Production.
  - Verify DNS/proxy status reaches `complete` in Clerk Dashboard.

### Step 2 — Align Clerk Production Instance Security & Settings
In Clerk Production (`ins_3KXovzwbtXWQgbRn5l0TOlae082`):
- **Bot protection:** Enable `captcha_enabled: true` (`smart` widget).
- **Email verification:** Confirm `auth_email.required_for_sign_up = true`, `verify_at_sign_up = true`, `verification_strategies = ["email_code"]`. Consider enabling `block_disposable_email_domains = true`.
- **Paths:** Set `sign_in = /sign-in`, `sign_up = /sign-up`, `after_sign_out_all = /sign-out`.
- **User profile fields:** Align `first_name` / `last_name` requirements with Development (`required: true` if onboarding expects them).
- **OAuth:** Configure Production Google OAuth credentials (own Google Cloud OAuth client ID/secret) if Google sign-in should be enabled in Production.
- **Organizations:**
  - Verify custom role keys exist in `role_set:default` matching `lib/clerk-org.ts`:
    - `org:super_admin`
    - `org:admin`
    - `org:tutor`
    - `org:lecturer`
    - `org:member`
  - Disable end-user self-service org creation (`organization_creation_defaults.enabled = false`) so only platform admins / backend code create institutions.
  - Delete the leftover test org `"op"` (`org_3KuVI1Rn1RtgoFcxTGS4a5aYAtU`) once verified unused.

### Step 3 — Separate Vercel Preview & Staging Environments First
- Create a dedicated **Preview/Staging** PostgreSQL database (never share Production `DATABASE_URL` with Preview!).
- Split Vercel env vars so **Preview** uses:
  - Clerk **Development** keys (`ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`: `pk_test_...`, `sk_test_...`, Dev `CLERK_WEBHOOK_SECRET`)
  - Preview/Staging `DATABASE_URL`
  - Preview/Staging Redis, R2 bucket, and non-prod email sender
- Verify a Preview deployment boots, signs in, and runs cleanly without touching Production data.

### Step 4 — Provision Production Clerk Organizations
- For every active `University` row in Production DB, create its corresponding organization in Clerk Production (`ins_3KXovzwbtXWQgbRn5l0TOlae082`) and record the exact mapping table:
  ```
  university_id | university_name | old_dev_clerk_org_id | new_prod_clerk_org_id | new_prod_clerk_org_slug
  ```

### Step 5 — Register Production Clerk Webhook Endpoint
- In Clerk Production -> **Webhooks**, create endpoint:
  - URL: `https://aplus-mentality.vercel.app/api/webhooks/clerk` (or custom domain)
  - Subscribed events (all **9** handled by `app/api/webhooks/clerk/route.ts`):
    - `user.created`, `user.updated`, `user.deleted`
    - `organization.created`, `organization.updated`, `organization.deleted`
    - `organizationMembership.created`, `organizationMembership.updated`, `organizationMembership.deleted`
  - Copy the new Production `whsec_...` signing secret (do NOT overwrite Vercel yet).

---

## 4. Maintenance Window & Cutover Steps

Announce a short maintenance window (15–30 minutes; all users will be signed out).

1. **Freeze Writes / Pause Background Sync**
   - Announce maintenance and stop any manual admin actions or seed scripts.
2. **Take Final Pre-Cutover DB Backup**
   - Capture one final `pg_dump` immediately before migration.
3. **Migrate Users into Clerk Production (`ins_3KXovzwbtXWQgbRn5l0TOlae082`)**
   - Import Dev users into Clerk Production using Clerk Backend API (`POST /v1/users`, setting `external_id = User.id`, verified primary email, username, first/last name, and password hash if exported) and capture the mapping:
     ```
     db_user_id | email | old_dev_clerk_id | new_prod_clerk_id
     ```
   - Create their Production organization memberships (`POST /v1/organizations/{new_prod_org_id}/memberships`) with their exact mapped Clerk role (`org:member`, `org:tutor`, `org:lecturer`, `org:admin`, `org:super_admin`).
   - *(Note: disable or pause webhook processing during bulk import—or rely on idempotency—only AFTER DB remapping completes so `user.created` does not collide with unmigrated `email`/`username` unique constraints!)*
4. **Remap Production PostgreSQL in a Single Atomic Transaction**
   - First verify all 26 FKs referencing `User.clerkId` have `ON UPDATE CASCADE`.
   - Inside `BEGIN; ... COMMIT;`:
     1. Update `University.clerkOrgId` and `University.clerkOrgSlug` using the §3 Step 4 mapping table.
     2. Update `User.clerkId` (`old_dev_clerk_id` -> `new_prod_clerk_id`) and `User.clerkOrgId` (`old_dev_clerk_org_id` -> `new_prod_clerk_org_id`). Because `User.clerkId` cascades, all 26 child FK columns update atomically.
     3. Update `OrganizationMembership.clerkOrgId` and `clerkOrgSlug` to the new Production org IDs (or mark old Dev rows `revoked` and insert active Production rows).
     4. Verify zero rows remain with Dev `org_3L...` / Dev `user_...` IDs and confirm `COUNT(*)` unchanged across `User`, `University`, `Course`, `AssessmentAttempt`, and `Material`.
   - If any assertion fails, execute `ROLLBACK;` immediately.
5. **Update Vercel Production-Only Environment Variables**
   - Scope each of these strictly to **`production` only** (leaving `preview` on Dev keys):
     - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` -> Production `pk_live_...`
     - `CLERK_SECRET_KEY` -> Production `sk_live_...`
     - `CLERK_WEBHOOK_SECRET` -> Production `whsec_...` (from §3 Step 5)
     - `NEXT_PUBLIC_CLERK_PROXY_URL` -> `https://aplus-mentality.vercel.app/__clerk` *(only if using proxy mode instead of custom domain CNAME)*
     - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
     - `NEXT_PUBLIC_SITE_URL=https://aplus-mentality.vercel.app` (or custom domain)
     - `DATABASE_URL` -> confirm `sslmode=verify-full` (eliminates `pg-connection-string` SSL warning)
6. **Trigger Production Redeploy**
   - Redeploy `main` on Vercel so client bundles embed the new `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (build-time inlined!).
7. **Post-Cutover Smoke Verification**
   - Test sign-in with an existing migrated student, tutor, lecturer, admin, and `SUPER_ADMIN` account (verify existing courses, attempts, and org scope load with zero 500s).
   - Test new user sign-up + email verification code -> verify Clerk webhook returns HTTP `200` and creates `User` in Postgres.
   - Check Vercel runtime logs for 15 minutes: zero `Institution not found for Clerk org`, zero Svix signature errors, zero Clerk middleware/domain errors.

---

## 5. Rollback Plan

If sign-in, webhooks, or tenant resolution fail during cutover:

1. **Restore Vercel Production Env Vars** from the §2 Step 3 snapshot (`pk_test_...`, `sk_test_...`, Dev `CLERK_WEBHOOK_SECRET`, remove `NEXT_PUBLIC_CLERK_PROXY_URL` if added).
2. **Redeploy Previous Known-Good Production Build** (instant rollback in Vercel Deployments UI to the deployment prior to cutover, which already has `pk_test_...` baked into its client bundle).
3. **Restore PostgreSQL** only if Step 4 (`COMMIT`) was executed:
   - Either run the inverse mapping transaction (`new_prod_clerk_id` -> `old_dev_clerk_id`, `new_prod_clerk_org_id` -> `old_dev_clerk_org_id`), **or** restore the final pre-cutover `pg_dump` / PITR snapshot taken in §4 Step 2 if any post-cutover writes occurred.
4. **Verify Rollback:** Confirm Dev user sign-in works on `https://aplus-mentality.vercel.app`, `/api/health` returns `200`, and `/admin/banners` / `/student` load without errors.
5. **Post-Mortem:** Inspect Clerk Production webhook delivery logs and Vercel function logs before rescheduling cutover.
