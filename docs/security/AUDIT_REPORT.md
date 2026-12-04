# A+ Mentality Security Audit Report

**Audit date:** 2026-12-03  
**Scope:** Repository review and one read-only `HEAD` request to the supplied site. No third-party infrastructure was probed.  
**Mode:** The initial audit was read-only. User-approved remediation is now proceeding on `security/hardening`.

## Executive summary

- **F-01:** The tutor-request handler already awaited its authorization check and tenant scope in the reviewed revision; regression coverage confirms it is not an open finding.
- **F-02/F-03:** Tenant boundaries and bulk-role escalation controls have been remediated and committed; F-04 now protects newly uploaded sensitive tutor documents, but existing assets still need owner-side migration.
- **F-05:** The initial production audit found 9 advisories; after the approved dependency update, both `npm audit` and `npm audit --omit=dev` report zero vulnerabilities.
- **Remaining work:** F-13 enforcement verification, F-14 production environment setup, F-15 history triage, and F-16 operational rollout remain pending; code changes F-06 through F-16 are committed. No site probing beyond the read-only response was performed.
- **Needs confirmation:** The supplied Vercel hostname returns `404 DEPLOYMENT_NOT_FOUND`, while CI deploys to Render; production headers and runtime therefore remain unverified.

## Scope, method, and limitations

- Reviewed the App Router, 100 API route files, server-action modules, proxy/auth helpers, Prisma schema/migrations, environment-variable usage, lockfile/package metadata, CI/deploy workflows, upload/privacy code, and existing tests.
- Read installed Next.js 16 docs for `proxy.ts`, CSP, Server Actions, and body limits before writing recommendations. In Next.js 16, `middleware.ts` is deprecated and renamed to `proxy.ts`; this repository uses `proxy.ts`.
- Ran `npm audit --omit=dev`, inspected installed versions, and issued one `curl -I` request to `https://aplusmentality.vercel.app`. No login, mutation, fuzzing, load test, third-party API request, or Cloudinary asset request was made.
- The site returned `404 DEPLOYMENT_NOT_FOUND` with an edge HSTS header. The live application's CSP, cookies, CORS, and other response headers could not be verified.
- A repository-history regex scan found **11 candidate commits** matching common token-prefix patterns. This is not proof of actual secrets; values were not printed. Gitleaks was unavailable, so candidates need a redacting scanner and triage.
- At audit delivery, `package-lock.json` was modified and left untouched; the user later approved including that synchronization with F-05, which now also records the dependency security updates. Full quality checks are being run after each finding commit.

## Phase 1 — Reconnaissance

### Stack inventory

Latest stable versions below are those observed from registry/official release information on the audit date. Deployment-provided versions are **Needs confirmation** where source cannot establish them.

| Technology | Repository/deployment version | Role | Latest stable | Known advisories / notes |
|---|---:|---|---:|---|
| Next.js | `16.5.0` installed; `^16.5.0` declared after F-05 | App Router, route handlers, server actions, proxy | `16.5.0` | Initial audit version `16.4.3` was in the affected `16.0.0–16.4.4` range for the November 2026 release; patched in `16.4.5`. |
| React / React DOM | `19.3.1` | UI/server components | `19.3.1` | No React advisory reported by audit. |
| TypeScript | `~5.9` declared | Application language/type checking | `7.0.2` | Major upgrade needs compatibility testing; not an advisory finding. |
| Prisma ORM/client | `7.10.1` | ORM, migrations, generated client | `7.10.1` (v7) | F-05 pins compatible `effect 3.22.1` for Prisma config; Prisma remains on v7. |
| PostgreSQL | Provider/server version **Needs confirmation** | Relational data store | `19.0` | Production version, TLS, DB role privileges, and backups are not in repository. |
| Clerk Next.js | `7.9.22` | Authentication, organizations, invitations, identity webhooks | `7.10.13` | No package advisory reported; dashboard/session config unverified. |
| Cloudinary SDK | `2.11.0` | Tutor documents, profile images, learning uploads | `2.11.0` | Sensitive-document uploader does not set restricted delivery type (F-04). |
| Upstash Redis SDK | `1.40.0` | Optional distributed rate-limit backend | `1.41.1` | Missing config selects process-local memory, not shared across instances. |
| Sentry Next.js | `11.23.0` installed; `^11.23.0` declared after F-05 | Error/performance telemetry | `11.23.0` | No explicit source-level PII scrubber; verify project settings/retention. |
| Serwist | `9.6.0` installed; `^9.5.13` declared | PWA/service worker | `9.6.0` (`@serwist/next`) | No advisory reported. |
| Node.js | CI selects major `22`; production runtime **Needs confirmation** | Build/test/runtime | `26.13.1` LTS; latest 22.x patch `22.23.5` | `setup-node` selects current 22.x patch; confirm deployed runtime. |
| Hosting | CI workflow targets Render; supplied hostname is Vercel | Build and deployment | N/A | Supplied host returned `404 DEPLOYMENT_NOT_FOUND`; no `vercel.json`. |
| Tests | Vitest `5.0.3`; 11 test files found | Unit/component testing | Not exhaustively inventoried | No API-handler security integration suite found in test inventory. |

### Attack-surface map

| Surface | Examples / location | Access boundary and observations |
|---|---|---|
| Public pages | `/`, `/about`, `/features`, `/pricing`, `/search`, `/sign-in`, `/sign-up`, `/join`, `/download`, `/privacy-policy`, `/terms-of-service` | Listed in `proxy.ts:8-26`. |
| Authenticated pages | `/onboarding`, `/explore`, student/tutor/lecturer/admin dashboards | `proxy.ts:31-47,67-177` applies dashboard prefix role checks. `/onboarding` is excluded by matcher but page calls Clerk `auth()` itself (`app/onboarding/page.tsx:12-17`). Dashboard layouts also call `requireAuth`, e.g. `app/(dashboard)/student/layout.tsx:13-20`. |
| API routes | 100 `app/api/**/route.ts` files: user/admin CRUD, courses, lessons, assignments, quizzes/tests, assessments/progress, uploads, chat, health, institutions, exports | Matcher includes `/api` and `/trpc` (`proxy.ts:180-188`). Role/tenant checks belong in handlers; `/api/admin/tutor-requests` has a handler-level role and institution check (F-01 verification note). |
| Proxy-exempt API paths | `/api/chat`, `/api/subscribe`, `/api/webhooks/*`, `/api/health/*`, `/api/institutions/*`, `/api/user/role`, `/api/users/me` | Proxy allows these; subscription validates and rate-limits in its handler, and sensitive user/role endpoints perform their own Clerk auth. Health returns status/timing only (`app/api/health/route.ts:5-29`). |
| Server actions | `'use server'` modules under `lib/actions/` | Treat every action as an untrusted POST entry point. Existing actions often authenticate/validate, but tutor CRUD lacks tenant checks (F-02). |
| Webhooks | Clerk Svix webhook: `app/api/webhooks/clerk/route.ts` | Verifies Svix headers/signature. Upserts and user anonymization are idempotent; failed deletion cleanup returns retryable 500. No processed-event ledger found. |
| Data stores | PostgreSQL via Prisma/`@prisma/adapter-pg`; optional Upstash Redis; Cloudinary media | `lib/prisma.ts:98-143` caches a global Prisma client and selects direct TCP, pooled TCP, or Accelerate based on URL. Actual URL, TLS, pool sizing, DB role, and provider settings are not visible. |
| External services/trust boundaries | Clerk, Cloudinary, Sentry, Upstash, Brevo, OpenRouter/AI providers, YouTube, Google Docs Viewer, Vercel Analytics/Speed Insights | `app/layout.tsx:10-16,60-81` loads Clerk/analytics; CSP allows service origins (`next.config.ts:29-44`). Admin PDF viewing sends a file URL to Google Docs Viewer (`components/FileViewer.tsx:17-24`, `app/(dashboard)/admin/assignments/[id]/submissions/page.tsx:39-46`). Confirm processor/data-transfer terms. |
| Uploads/user content | `/api/upload`, `/api/upload/tutor-document`, tutor application documents | Uploads are server-authenticated and have size/type checks and rate limits, but sensitive tutor docs use public Cloudinary delivery by default (F-04). |

### Data flow and personal data

1. **Sign-up:** Clerk creates identity; signed `user.created` webhook upserts Clerk ID, primary email, username, name, and image into `User` (`app/api/webhooks/clerk/route.ts:74-125`). Application roles are stored in DB; Clerk role sync is restricted to student/tutor/lecturer at lines 7-35.
2. **Onboarding:** authenticated user writes institution, programme, branch, year, period, and `onboarded` through `PATCH /api/users/me` (`app/api/users/me/route.ts:18-56`). Successful onboarding may add user to institution's Clerk organization (`:58-81`). A reset path that could enable tenant reassignment was blocked by F-07.
3. **Tutor request:** `POST /api/student/tutors/[id]/request` derives student from session and stores name, email, optional phone, message, course need, session type, quoted rate, and preferred time (`app/api/student/tutors/[id]/request/route.ts:9-43`; `prisma/schema.prisma:1228-1252`). This is not a confirmed booking.
4. **Progress/assessment:** enrollment/progress and lesson-completion records are in PostgreSQL. Attempts, answers, scores, feedback, and integrity signals (tab switches, fullscreen exits, copy attempts, violations) are stored in `AssessmentAttempt`/`Answer` (`prisma/schema.prisma:1017-1049`). Student assessment and quiz routes now use the Clerk ID required by the related foreign keys (F-11 resolved).
5. **Tutor applications:** PostgreSQL stores contact details, NRC number/front/back URLs, Grade 12 results, academic records, references, teaching location/schedule, and pricing (`prisma/schema.prisma:1265-1331`). Documents are uploaded to Cloudinary and their URLs returned/stored (`app/api/upload/tutor-document/route.ts:72-105`).
6. **Other PII:** persisted chat conversations/messages (`prisma/schema.prisma:1087-1119`), student assessment/submission records, tutor contact profiles, and tutor requests. Sentry/analytics may receive diagnostic/usage data; exact collection/retention needs provider-console verification.

**Booking/payment status:** no confirmed booking/session-slot model or payment provider/route was found. `TutorRequest` is the current request record. Treat booking/payment as a new feature with concurrency and privacy controls.

## Phase 2 — Vulnerability analysis

| Area | Result |
|---|---|
| AuthN/AuthZ and IDOR | Proxy covers APIs and dashboard routes, and Next.js 16 `proxy.ts` convention is correct. The API proxy does not apply the `/admin` page-role map to `/api/admin/*`; handlers must. Tutor-request listing already awaits its role check and filters institution admins (F-01 verification note). Tenant scope fixes for F-02 and F-08 are committed. `CVE-2025-29927` affects older Next.js ranges through 15.2.2 and is not applicable to installed Next.js 16.5.0; the custom early-return marker is removed (F-06). |
| Input/injection | Zod is used in environment validation and selected actions, but route validation remains inconsistent. Assignment update passed the whole body into Prisma (F-02); tutor requests now use strict bounded schemas (F-12 resolved). Newsletter input validation was added with F-06. No `$queryRawUnsafe`/`$executeRawUnsafe` found; raw queries are tagged static SQL. No user-controlled SSRF fetch/open redirect confirmed; invitation redirect is built from site config. JSON-LD uses static metadata; liquid-glass SVG is locally generated rather than user HTML. |
| Secrets/config | Only `.env.example` found in working tree; no actual `.env` identified. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`/`NEXT_PUBLIC_SITE_URL` are public by design; no server secret found under `NEXT_PUBLIC_*`. History regex found 11 candidates, not triaged as real/false positives. Preview/Production environment separation is **Needs confirmation**. |
| Webhooks | Svix headers/signature verification implemented. SDK handles signature/timestamp verification; no persisted event-ID dedup table. Upserts and deletion anonymization are idempotent; deletion failures return retryable 500 (F-09 resolved). |
| Transport/headers | `next.config.ts:27-50` sets the enforced CSP, frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy, and Permissions-Policy. Enforced CSP still permits script `unsafe-inline`/`unsafe-eval`; nonce policy is report-only pending browser compatibility review (F-13). HSTS appeared on Vercel 404 edge response, not an app response. Wildcard CORS in source limited to static PWA/asset links (`:53-76`); no credentialed API CORS found. Clerk cookie flags **Need confirmation**. |
| Abuse resistance | Chat/upload, newsletter, and tutor-request paths call limiters; in-memory fallback is now development/test-only and production requires Redis. Tutor requests are schema-validated and limited per user; Server Actions are capped at 6 MB to accommodate the existing 5 MB image action (F-12 resolved). Signup bot protection is **Needs confirmation** in Clerk settings. |
| Database | PostgreSQL/Prisma established; useful unique constraints/indexes exist. `Enrollment.userId` remains restrictive by design; F-09 now anonymizes accounts and preserves enrollment history rather than deleting the user row. Least-privilege credentials, SSL, pooler, backups/restore, production DB version are **Needs confirmation**. |
| Dependencies/supply chain | Initial `npm audit --omit=dev`: 9 advisories (F-05); post-remediation full and production audits both return 0. Root ranges use `^`/`~`; package-lock v3 pins resolutions. CI now has read-only token permissions, uses placeholders, and pins third-party actions; production environment protection still needs owner configuration (F-14). |
| Privacy/compliance | Data includes account/contact data, education records, assessments/submissions, and tutor NRC/academic documents. The privacy notice now describes de-identified academic/shared content retention and removal of tutor identity documents (F-09). Legal basis, registration, international transfers, retention schedule, DPO obligations require review against Zambia's Data Protection Act by privacy/legal lead. |
| Logging/monitoring | `SecurityAuditEvent` now records high-risk role, tutor, assignment, account, and institution changes; Sentry scrubs identity/request data and client replay is disabled (F-16 implemented). Production migration/DB grants, retention, alert rules, and Sentry project settings remain unverified. |

## Phase 3 — Findings

Likelihood and impact are qualitative and assume deployment as configured. Scenarios are conceptual; no exploit payloads are included.

**F-01 disposition (not an open finding):** The checked revision already awaits `getAuthUser`, rejects missing admin authorization, fails closed for an unscoped `ADMIN`, filters requests by the tutor's institution, and selects a bounded DTO. Three regression tests now cover unauthorized, institution-admin, and super-admin behavior.

### F-02 — Institution-level admins can cross tenant boundaries; assignment update is mass-assignment prone (resolved)

- **Severity:** High
- **Likelihood × Impact:** Medium × Critical
- **Location:** `lib/auth/scope.ts:70-80,90-112,251-261`; `lib/actions/user-admin.ts:36-46`; `app/api/assignments/route.ts:8-97,243-345`; `app/api/assignments/[id]/route.ts:18-55,65-101`; `app/api/admin/tutors/route.ts:17-33,40-105`; `app/api/admin/tutors/[id]/route.ts:14-29,36-68,78-88`; `lib/actions/tutor-crud.ts:12-22,66-121,124-155`; `app/(dashboard)/admin/banners/page.tsx:13-47,62-75`
- **What's wrong:** Shared scope helpers treat `ADMIN` and `SUPER_ADMIN` as globally equivalent; course scope returns an empty filter for both. This conflicts with code explicitly limiting `ADMIN` to its institution (`lib/actions/user-admin.ts:32-46,102-109`). Tutor CRUD accepts any admin without target-institution check. Assignment mutation handlers authenticated by role but did not validate target scope; the legacy PUT passed a broad request body to Prisma. Assignment GET responses included all submissions for an in-scope assignment, exposing classmates' academic records to students. Banner admin query also had no institution filter and cached by banner scope only. `requireSameInstitution` skipped comparison if an admin had no institution, rather than failing closed.
- **Realistic scenario:** Institution A admin reads student submissions from B, changes/deletes B's assignment, or edits a tutor in B and changes verification/activation state; a student in A also reads classmates' grades/submissions from A. If `ADMIN` is intentionally global, confirm that design; current user-management/search code documents institution-scoped admins.
- **Evidence (redacted):** `isResourceInFullScopeFromUser` returned true for both admin roles; assignment GET included every submission and user details; legacy assignment PUT used unfiltered `data`; tutor handlers queried/updated by ID without tenant scope. `requireSameInstitution` skipped comparison when an `ADMIN` had null `institutionId` (`lib/actions/user-admin.ts:36-46`). Banner query selected by scope only and had a static cache prefix (`app/(dashboard)/admin/banners/page.tsx:13-47`).
- **Fix — exact replacement:** Distinguish global role from tenant admin in helpers and every mutation; validate fields with Zod.

```ts
if (user.role === 'SUPER_ADMIN') return true;
if (user.role === 'ADMIN') {
  return Boolean(user.institutionId &&
    course?.programme?.institutionId === user.institutionId);
}
```

  For assignments/tutors, load target institution and deny when an `ADMIN`'s institution differs; allow global scope only for `SUPER_ADMIN`. Replace assignment `data: body` with parsed explicit fields; validate destination course against same institution.
- **How to verify:** Seed institutions A/B and admins plus two students. Assert A cannot read/modify/move/delete B's assignment/tutor or read B's submissions; a student receives only their own submission, and unassigned tutors/lecturers cannot see grading data. Assert `SUPER_ADMIN` remains global. Zod tests reject ownership/tenant fields.
- **Effort:** M

### F-03 — Bulk role endpoint permitted self-promotion and privilege escalation (resolved)

- **Severity:** High
- **Likelihood × Impact:** Medium × Critical
- **Location:** `app/api/users/promote/bulk/route.ts:10-58,60-84`
- **What's wrong:** Endpoint accepts every enum role, checks only an optional institution match for target IDs, and does not enforce hierarchy, prevent self-targeting, or limit batch size. Tenant admin can include own ID and request `SUPER_ADMIN`; if their institution is null, tenant check is skipped. Updates run concurrently without an all-or-nothing transaction.
- **Realistic scenario:** Malicious/compromised lower-privileged administrator promotes their own account or peer to `SUPER_ADMIN`.
- **Evidence (redacted):** `validRoles = Object.values(Role)` accepts `SUPER_ADMIN`; DB update writes `{ role: newRole }`; no self/hierarchy check.
- **Fix — exact replacement:**

```ts
if (adminRole === 'ADMIN') {
  if (!adminInstitutionId || userIds.includes(adminClerkId) ||
      !['STUDENT', 'TUTOR', 'LECTURER'].includes(newRole) || userIds.length > 100) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  // Load all targets; enforce same institution and checkRoleHierarchy for each.
}
```

  Perform DB role changes atomically, then sync Clerk roles after commit.
- **How to verify:** Test self-promotion, hierarchy violations, cross-institution targets, null institution, oversized list, and valid in-scope change. Assert no partial updates if one target fails.
- **Effort:** M

### F-04 — Tutor identity and academic documents used public Cloudinary delivery (new uploads resolved; legacy assets pending)

- **Severity:** High
- **Likelihood × Impact:** Medium × Critical
- **Location:** `app/api/upload/tutor-document/route.ts:65-105`; `prisma/schema.prisma:1265-1308`; `app/(dashboard)/admin/tutor-applications/[id]/page.tsx:199-289,370-447`
- **What's wrong:** Uploader sends NRC scans, results, academic records without restricted delivery `type`; Cloudinary default `upload` delivery makes assets public by URL. URL is returned/stored. No Cloudinary asset was requested/probed; account-level policy needs owner-side confirmation.
- **Realistic scenario:** Document URL copied from application/browser history/support ticket/log can be opened by a non-reviewer; unpredictable public ID does not make it private.
- **Evidence (redacted):** Upload options omit access restriction; DB stores NRC URLs/numbers and records; admin page links directly to URLs. Cloudinary docs state default `upload` delivery is public.
- **Fix — exact replacement:**

```ts
{
  folder: `aplusmentality/${folder}/${authResult.user.id}`,
  resource_type: resourceType,
  type: 'authenticated',
  use_filename: true,
  unique_filename: true,
}
```

  Do not persist/return public URLs; generate short-lived signed URLs only from admin-authorized server handler. Delete Cloudinary `publicId`s per retention policy.
- **How to verify:** After remediation, use owned test upload only: anonymous asset request fails; authorized admin gets signed expiring URL. Check console access mode without probing other tenants' assets. Verify retention deletion handles stored files.
- **Effort:** M

### F-05 — Installed dependency graph included known advisories (resolved)

- **Severity:** High
- **Likelihood × Impact:** Medium × High
- **Location:** `package.json:20-69`; `package-lock.json`; audit paths under `node_modules/`
- **What's wrong:** `npm audit --omit=dev` reports 9 vulnerabilities: 1 critical, 4 high, 4 moderate. Critical: `cross-spawn 7.0.0–7.0.6` (Windows command injection when spawning batch files). High: `effect <=3.22.0`, `fast-uri 3.0.0–3.1.8` (including URL/SSRF parsing advisories). Moderate: `glob`, `minimatch`, Next `16.4.3`, `terser`. No direct app call to cross-spawn or user-controlled fast-uri parsing found, so reachability is conditional; packages remain in dependency graph. Next `16.4.3` is below official November 2026 patch `16.4.5`; latest stable observed `16.5.0`. Source scan found no `'use cache'` directive, but did find `unstable_cache` in the admin banners page; review the associated cache advisory and tenant keying rather than treating all cache issues as inapplicable. Other audit entries include image-optimization and Edge-response advisories.
- **Realistic scenario:** Vulnerable transitive dependency is invoked by a reachable path or compromised build/test process; Next flaw exposes cached data or mishandles image/response behavior depending on advisory.
- **Evidence (redacted):** Initial `npm audit --omit=dev` exited 1 with 9 vulnerabilities (4 moderate, 4 high, 1 critical), including `GHSA-ghv9-86vm-4v8m` (`cross-spawn`), `GHSA-7589-6fvf-x4pw` (`effect`), and seven Next.js advisories. After remediation, `npm audit` and `npm audit --omit=dev` both report zero; installed Next.js and `eslint-config-next` are `16.5.0`, Sentry is `11.23.0`, `effect` is `3.22.1`, and `postcss-selector-parser` is `6.1.5`. Prisma remains `7.10.1`; no forced downgrade was used.
- **Fix — exact package/config change:** Upgrade Next.js and matching ESLint config, patch Sentry, and override vulnerable transitive versions within compatible major lines.

```json
"next": "^16.5.0",
"eslint-config-next": "16.5.0",
"@sentry/nextjs": "^11.23.0",
"overrides": {
  "@prisma/config": { "effect": "3.22.1" },
  "postcss-selector-parser": "6.1.5"
}
```

- **How to verify:** `npm ls next eslint-config-next @sentry/nextjs effect postcss-selector-parser`; `npm audit`; `npm audit --omit=dev`; then lint, type-check, build, tests. Do not use `npm audit fix --force`.
- **Effort:** M

### F-06 — Client-controlled marker skipped all proxy authorization logic (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Medium × High
- **Location:** `proxy.ts:67-73,111-115,144-148` (original vulnerable lines); `app/api/subscribe/route.ts:9-25` (original handler)
- **What's wrong:** Before remediation, the proxy trusted an ordinary request header as proof of an internal request and immediately returned `NextResponse.next()`, bypassing authentication, org, and role checks. Internal role lookups already target `/api/user/role`, which is explicitly a public proxy path and authenticates in its handler. `/api/subscribe` was not protected by a route-level limiter, so the bypass could reach an email-sending route.
- **Realistic scenario:** An unauthenticated caller forges the internal marker and reaches pages/routes otherwise gated by proxy; an unthrottled subscription request can trigger repeated email sends.
- **Evidence (redacted):** Early return precedes `auth()` at `proxy.ts:70-73`; internal fetches set the same marker at lines 113-115 and 146-148. No header value or request payload reproduced here.
- **Fix — exact change:** Remove the early-return branch and stop adding the marker to internal fetches. Keep authorization in each handler; add rate limiting to subscription endpoint.
- **How to verify:** Integration test that a forged internal marker does not bypass login/role checks; test subscription abuse control with a test mail transport, not production email.
- **Effort:** S
- **Resolution:** Removed the marker bypass and marker headers from internal fetches; `/api/subscribe` is explicitly public, validates input with Zod, and limits by hashed IP and email keys. `proxy.test.ts` and `app/api/subscribe/route.test.ts` pass (5 tests).

### F-07 — Onboarded students could reset their status and change institution (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Medium × High
- **Location:** `app/api/users/me/route.ts:20-31,41-51`; `app/(dashboard)/student/layout.tsx:16-20`
- **What's wrong:** The institution-change guard checked the current database `user.onboarded`, but the same self-service body could set `onboarded` to `false`. A later request could then change institution/programme/branch. Whether initial institution selection should require independent student verification is **Needs confirmation**; this report does not assert that self-selection is unauthorized.
- **Realistic scenario:** Before the fix, a student could clear onboarding and then move their own account to another tenant. The reset is now blocked. If claimed institution membership needs verification during first onboarding, that remains a product/policy decision.
- **Evidence (redacted):** `body.onboarded` is persisted at line 50; the guard only examines the old value at lines 20-31.
- **Fix — exact change:** Make completion a server-controlled one-way transition. Reject self-service attempts to clear `onboarded`; permit post-onboarding institution changes only through an authorized admin reassignment flow.

```ts
if (user.role === 'STUDENT' && user.onboarded && body.onboarded === false) {
  return NextResponse.json({ error: 'Onboarding cannot be reset by the account owner' }, { status: 403 });
}
```

- **How to verify:** Test that a student cannot reset onboarding, change institution after completion, or pair a programme/branch with another institution; test approved admin reassignment separately.
- **Effort:** S
- **Resolution:** Added the `STUDENT && onboarded && body.onboarded === false` guard before building update data. Two route regression tests pass.

### F-08 — Search returned announcements without institution scope (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Medium × Medium
- **Location:** `app/api/search/route.ts:21-33,35-97`; institution-specific announcement behavior is described in `app/api/announcements/route.ts:6-10`
- **What's wrong:** Search scoped courses, past papers, slides, and videos by institution, but the announcements query applied no institution condition. The response includes announcement title and full content, contrary to the stated tenant isolation and announcement targeting.
- **Realistic scenario:** A student searching a phrase could see an announcement intended for another university.
- **Evidence (redacted):** The original announcement `where` contained only text matching; no cross-tenant result was retrieved.
- **Fix — exact change:** Filter announcements to global plus the caller's institution; let `SUPER_ADMIN` alone opt into all tenants. When a regular admin searches, scope to their own institution as well.

```ts
const institutionScope = isSuperAdmin
  ? {}
  : { OR: [{ institutionId: null }, ...(institutionId ? [{ institutionId }] : [])] };
const where = {
  ...institutionScope,
  AND: [{ OR: [
    { title: { contains: q, mode: 'insensitive' } },
    { content: { contains: q, mode: 'insensitive' } },
  ] }],
};
```

- **How to verify:** Seed a global, A-only, and B-only announcement. Search as student/admin in A returns global+A, never B; Super Admin can search all.
- **Effort:** S
- **Resolution:** Added global-plus-tenant filtering for announcements and a fail-closed course scope when the caller has no institution; only `SUPER_ADMIN` receives global search results. The two search-scope regression tests pass.

### F-09 — User-deletion webhook acknowledges failed data deletion (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Medium × High
- **Location:** `app/api/webhooks/clerk/route.ts:134-145,272`; `prisma/schema.prisma:613-627`; `prisma/migrations/20261101112924_sync_current_schema/migration.sql:341-342`
- **What's wrong:** The deletion handler catches every Prisma failure, logs it, and continues to return HTTP 200. The latest migration sets `Enrollment_userId_fkey` to `ON DELETE RESTRICT`; users with enrollments (and other restrictive user relations) prevent `prisma.user.delete` from succeeding. The provider will receive success and may not retry. Cloudinary tutor-application objects also have no deletion path here. This conflicts with the published 30-day removal promise.
- **Realistic scenario:** A student deletes their identity; application PII remains in PostgreSQL because an enrollment blocks deletion, while webhook reports success. Uploaded identity files may remain in Cloudinary even when DB cleanup succeeds.
- **Evidence (redacted):** FK action in migration line 342 is restrictive; webhook catches the error at lines 141-144 and falls through to success at line 272.
- **Fix — exact change:** Define retention/anonymization per related model, perform cleanup transactionally, delete external assets idempotently, treat “already absent” as success only, and return a retryable non-2xx response for other failures.

```ts
catch (error) {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'P2025') return new Response('Webhook received', { status: 200 });
  console.error('User deletion cleanup failed', { code });
  return new Response('Deletion cleanup failed', { status: 500 });
}
```

- **How to verify:** Use a test identity with enrollment, submission, tutor-application, and Cloudinary test asset. Confirm approved retention policy is applied, all remaining PII/assets are handled, transient failures return 5xx, and duplicate deletion event is idempotent.
- **Effort:** M
- **Resolution:** Account deletion now replaces direct identifiers with a random tombstone and preserves linked academic records through the existing `ON UPDATE CASCADE` relations. It deactivates tutor profiles, removes tutor-application identity documents from Cloudinary, clears application identity fields, revokes memberships, and removes non-retained private account data. Cloudinary `ok` and `not found` results are idempotent; database or media failures return HTTP 500 for retry, while an absent user or concurrent duplicate is acknowledged. The selected retention policy is reflected in the privacy notice. Five mocked webhook tests pass; no live database or Cloudinary assets were accessed.

### F-10 — Assessment submission does not bind attempt to route assessment (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Low × High
- **Location:** `app/api/student/assessments/[id]/submit/route.ts:38-75,77-94`
- **What's wrong:** Handler verifies the attempt exists and compares its user to the student, but never checks `attempt.assessmentId === id`. It loads questions using route `id`, grades the supplied answers against that assessment, then writes the grade to `attemptId`.
- **Realistic scenario:** A student submits their own attempt ID with a different assessment route ID and causes their attempt to be graded against the other assessment's questions. Reachability is reduced by the separate attempt-FK mismatch (F-11), so verify in an integration environment after identity mapping is fixed.
- **Evidence (redacted):** Attempt read selects by `attemptId` at lines 39-41; assessment read uses route `id` at lines 59-64; no equality check appears between them.
- **Fix — exact change:** After loading attempt, reject unless `attempt.assessmentId === id`; use attempt's authoritative assessment ID for grading. Make submitted-state transition conditional/transactional to avoid concurrent duplicate submissions.

```ts
if (attempt.assessmentId !== id) {
  return NextResponse.json({ error: 'Attempt does not belong to this assessment' }, { status: 403 });
}
```

- **How to verify:** Student A cannot submit attempt X under another assessment ID; correct assessment submits normally; duplicate/concurrent submit does not replace a completed grade.
- **Effort:** S
- **Resolution:** The handler now rejects attempts whose `assessmentId` differs from the route before loading questions. A conditional update inside a Prisma transaction claims only an unsubmitted attempt and commits grading, best-score updates, and optional form responses atomically; concurrent submissions receive HTTP 409. Three route regression tests pass, including the reproduction that previously returned HTTP 200 for a mismatched assessment.

### F-11 — Assessment attempts use internal user IDs against Clerk-ID foreign keys (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** High × Medium
- **Location:** `app/api/student/assessments/[id]/start/route.ts`; `app/api/student/assessments/[id]/submit/route.ts`; `app/api/attempts/answer/route.ts`; `app/api/student/assessments/route.ts`; `app/api/ai/insights/route.ts`; `app/api/quizzes/[id]/submit/route.ts`; `prisma/schema.prisma:1017-1023,1052-1058`; migrations `20250101000000_init/migration.sql` and `20261101112924_sync_current_schema/migration.sql`
- **What's wrong:** Assessment, form-response, enrollment, and quiz-submission foreign keys reference `User.clerkId`, but several API handlers queried, checked, or wrote `User.id` (internal cuid). Those paths could reject valid owners, hide attempt history, or fail database foreign-key checks. `AttemptOverride.userId` is not a foreign key and may contain historical internal IDs.
- **Realistic scenario:** A student starts an assessment or submits a quiz but receives a server error or an incorrect authorization response; assessment history and AI insights may appear empty.
- **Evidence (redacted):** Prisma schema and initial/current migrations reference `User.clerkId` for the constrained records. No production data was queried.
- **Fix — exact change:** Keep the existing foreign-key design and use `clerkId` consistently for attempt, form-response, enrollment, and quiz-submission reads/writes and owner checks. For the unlinked `AttemptOverride` table, query only the current Clerk ID and that same user’s legacy internal ID, preferring the Clerk-ID row if both exist.

```ts
where: { userId: student.clerkId }
```

- **How to verify:** Nine focused route tests cover start, submit, duplicate submit, form responses, answer ownership, assessment history, AI insights, and quiz enrollment/submission. No production database was accessed; the schema already has Clerk-ID foreign keys, so no relation migration was needed. No backfill was attempted for unlinked `AttemptOverride` records.
- **Effort:** M
- **Resolution:** All identified API paths now use the Clerk ID required by the schema; current Clerk-keyed overrides take precedence while a per-user legacy fallback is preserved. The nine focused tests pass. Production records were not inspected, so any future cleanup of legacy `AttemptOverride` values remains an owner-controlled data review.

### F-12 — Unvalidated, unthrottled request paths and oversized Server Actions (resolved)

- **Severity:** Medium
- **Likelihood × Impact:** Medium × Medium
- **Location:** `app/api/student/tutors/[id]/request/route.ts:19-43`; `app/api/subscribe/route.ts:9-25`; `lib/rate-limit.ts:12-25,37-60,72-93`; `next.config.ts:13-16`
- **What's wrong:** Tutor request parses arbitrary JSON and only checks truthiness of `message`; numeric/date/enum fields are coerced or stored without bounds and the route has no limiter. Newsletter validation and limits were fixed under F-06. When Redis config is missing, the shared limiter is process-local and not multi-instance safe. Server Action body allowance is `50mb`, while installed Next docs specify `1mb` default; media uploads should use dedicated endpoints instead.
- **Realistic scenario:** One signed-in user floods tutor requests, stores oversized/malformed data, or uses large action bodies to increase server resource consumption. No load test was run.
- **Evidence (redacted):** Request bodies are parsed directly at the cited lines; limiter only protects routes that call it; configuration sets 50 MB.
- **Fix — exact schema/config change:** Add a strict Zod schema with bounded fields; use distributed per-user/IP limiters; require Redis in production; retain the dedicated 5 MB image upload action while reducing the generic Server Action ceiling to 6 MB.

```ts
const tutorRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  courseNeeded: optionalText(120),
  sessionType: z.enum(['PERSONAL', 'GROUP']).default('PERSONAL'),
  quotedRate: boundedOptionalRate,
  preferredAt: boundedOptionalDate,
  studentPhone: optionalText(40),
}).strict();
```

  Set `experimental.serverActions.bodySizeLimit` to `6mb`: the existing tutor-image action accepts a 5 MB file, and installed Next.js docs say multipart overhead counts toward the limit.
- **How to verify:** Nine mocked tutor-route cases cover normalization, malformed and invalid fields, unknown fields, and rate-limit denial; two limiter tests cover local fallback and production fail-closed behavior. Redis was not accessed, so cross-instance behavior was not exercised.
- **Effort:** M
- **Resolution:** Tutor requests now use strict bounded Zod validation and a five-per-minute per-user Redis limiter keyed by a SHA-256 hash of the Clerk ID. The shared limiter uses in-memory storage only outside production and throws when Redis is unconfigured or unavailable in production, preventing protected routes from silently becoming single-instance-only. The Server Actions body limit is reduced from 50 MB to 6 MB to accommodate the existing 5 MB upload plus multipart overhead. The full suite now passes all 307 tests; no live Redis or deployment configuration was accessed.

### F-13 — CSP permits inline and evaluated scripts (report-only rollout; enforcement pending)

- **Severity:** Low
- **Likelihood × Impact:** Low × Medium
- **Location:** `next.config.ts:27-44`; `proxy.ts`; `app/layout.tsx`; `app/page.tsx`; installed guide `node_modules/next/dist/docs/app/guides/content-security-policy.md:24-86,179-207,385-415`
- **What's wrong:** The enforced `script-src` in `next.config.ts` still permits `unsafe-inline` and `unsafe-eval` in production. A stricter per-request nonce policy is now sent as `Content-Security-Policy-Report-Only`, but it is not enforced until real Clerk/analytics compatibility is verified.
- **Realistic scenario:** If untrusted content later reaches an executable context, the permissive script policy makes exploitation easier than a nonce-based policy.
- **Evidence (redacted):** Static policy explicitly includes both keywords at `next.config.ts:36`; installed Next docs recommend per-request nonce and note production does not require `unsafe-eval` by default.
- **Fix — exact config change:** Generate a fresh nonce in `proxy.ts`, forward it with the CSP request header to Next.js, and send a strict script policy in `Content-Security-Policy-Report-Only`. Keep the existing enforcing CSP during rollout, then remove `unsafe-eval` in production and script `unsafe-inline` after browser compatibility checks. Keep `frame-ancestors` restrictive; do not put a static nonce in `headers()`.
- **How to verify:** Five proxy tests check a fresh per-request nonce, request-header forwarding, the report-only script policy, auth-page matcher coverage, API exclusion, and the onboarded-user fallback; focused lint passes. Production browser validation with Clerk/analytics remains pending because the supplied production hostname returns `404 DEPLOYMENT_NOT_FOUND`.
- **Effort:** M
- **Resolution:** Report-only nonce CSP is active for page responses and the existing JSON-LD script uses the request nonce. The root layout now reads request headers, as required by Next.js 16, which disables static optimization/ISR and makes app pages render per request; this performance/caching tradeoff must be reviewed. The existing enforcing policy remains unchanged until Clerk/analytics browser testing is completed; this finding is not yet fully closed.

### F-14 — CI exposes secrets to PR test/build code without explicit least-privilege (workflow hardened; environment setup pending)

- **Severity:** Low (production-secret use not confirmed)
- **Likelihood × Impact:** Low × Critical
- **Location:** `.github/workflows/ci.yml`; `.github/workflows/deploy.yml`
- **What's wrong:** `pull_request` CI previously passed database, Clerk, Cloudinary, Redis, AI, and mail secrets to test/build processes. Same-repository PR code could modify tests/build scripts and read its job environment; fork PRs normally do not receive repository secrets. Both workflows lacked explicit token permissions and used mutable action tags. The old Render action reference could not be resolved.
- **Realistic scenario:** Malicious or compromised same-repository change exfiltrates CI secrets or uses them against production services; a moved action tag changes build behavior.
- **Evidence (redacted):** The original `pull_request` workflow injected GitHub secrets into `npm test` and `npm run build`; no secret values were read. The updated CI workflow has no secret references, and the deploy workflow exposes only the DB URL during migration and the Render hook during deploy.
- **Fix — exact workflow change:** Set `contents: read`, use inert local/test placeholders in PR and build steps, keep migration/deploy credentials in a protected main-branch environment and expose them only to the required steps, pin actions to reviewed full SHAs, and preserve backward-compatible database migrations.

```yaml
permissions:
  contents: read
```

- **How to verify:** Source review confirms no secret references in PR CI and only step-scoped deploy secrets; official upstream refs confirm the action SHAs; the Prisma schema validates using the local-only placeholder URL. GitHub environment protection and secret configuration must still be verified by the repository owner; no real migration or Render deploy was run.
- **Effort:** M
- **Resolution:** Both workflows now grant only `contents: read`; PR/build steps use non-credential placeholders. `actions/checkout` and `actions/setup-node` are pinned to verified release SHAs. The deploy job targets a `production` environment, runs build before migrations, scopes `DATABASE_URL` to the migration step, and uses a service-specific Render deploy hook instead of the unavailable action. Required reviewers and the `DATABASE_URL`/`RENDER_DEPLOY_HOOK_URL` environment secrets are not configured or verified in this repository; F-14 remains open until the owner completes that setup.

### F-15 — Historical-secret scan candidates need redacted triage

- **Severity:** Low (unconfirmed)
- **Likelihood × Impact:** Needs confirmation × Potentially High
- **Location:** Git history; 11 matching commits. Candidate paths and values were not printed.
- **What's wrong:** A narrow regex scan matched common secret prefixes in 11 commits, but matches may be documentation, placeholders, or real credentials. No actual secret is asserted or shown. Gitleaks was unavailable.
- **Realistic scenario:** If a candidate is a live credential, deleting it from the current tree would not revoke copies present in Git history or clones.
- **Evidence (redacted):** Commit count only; no token, hash, connection string, or candidate contents disclosed.
- **Fix — exact action:** Run a trusted redacting Git-history scanner, triage candidates without publishing them, revoke/rotate every confirmed credential, check usage/audit logs, and remove history only after coordination. Keep `.env.example` placeholders and CI secrets out of Git.
- **How to verify:** `gitleaks git --log-opts=--all --redact` (or approved equivalent) returns no untriaged findings; confirm rotations with each provider's owner console.
- **Effort:** S
- **Status:** Not closed. `gitleaks` is unavailable in this environment, and the `winget` package search crashed before returning results. No alternate scanner or raw-history dump was used; the 11 existing candidates remain owner-only triage items, and no credential rotation or provider-console check was possible.

### F-16 — No durable security audit trail or explicit telemetry PII scrubber (audit/PII controls implemented; operations pending)

- **Severity:** Low
- **Likelihood × Impact:** Medium × Medium
- **Location:** `prisma/schema.prisma:1570-1605`; `prisma/migrations/20261204090000_add_security_audit_events/migration.sql`; `lib/security/audit.ts`; role, tutor, assignment, invitation, institution-change, user-admin, and Clerk-webhook mutations; all Sentry config files; `proxy.ts`; `lib/auth.ts`
- **What's wrong:** The original code had no durable audit trail for privilege, tenant, tutor, assignment, or account-deletion changes; proxy/auth logs included stable Clerk IDs; Sentry had no source-level identity/request scrubber and captured session replay.
- **Realistic scenario:** A disputed privilege change or unauthorized data access cannot be reliably attributed; a captured request may include more identifying data than intended.
- **Evidence (redacted):** Sentry configurations had no `beforeSend`; client code called `Sentry.setUser` with emails and IDs, and replay was sampled on 10% of sessions/100% of error sessions. No production logs or Sentry events were inspected.
- **Fix — exact schema/config change:** Add an append-only audit event with pseudonymous DB actor/entity IDs, tenant, action, entity type/ID, timestamp, and request correlation ID only. Add immutable DB triggers and idempotent event insertion; scrub Sentry user/request/context/breadcrumb/exception payloads, disable replay, and avoid logging identities or provider response bodies.
- **How to verify:** Audit-helper and scrubber tests verify minimal event fields and removal of identifying/request content; role-sync and webhook tests verify event creation. `prisma validate`, client generation, typecheck, the production build, and all 310 tests pass. Focused lint passes for the new audit/proxy/Sentry helpers; full lint still reports 792 errors and 276 warnings across the repository, including legacy `any` usage in affected route files. No production migration, database role, Sentry project setting, or alerting rule was inspected.
- **Effort:** M
- **Resolution:** The migration creates indexed `SecurityAuditEvent` records, revokes public update/delete/truncate privileges, rejects mutation with triggers, and uses a unique `(requestId, action, entityType, entityId)` key with `skipDuplicates`. Transactional audit writes now cover role changes, tutor creation/update/verification/status, tutor applications, assignment CRUD/grading, invitations, account lifecycle/onboarding, institution requests/decisions, and Clerk organization membership. Client/server/edge Sentry configs scrub identity, request, extra, tag, message, breadcrumb, and exception-message fields; replay and `Sentry.setUser` were removed, and request bodies/user info are disabled. Production migration/DB grants, retention and alert policies, Sentry project-side settings, and dedicated data-subject request tracking remain unverified or unimplemented; no production data or settings were accessed.

### Needs confirmation — not asserted as confirmed vulnerabilities

- **Deployment:** supplied `https://aplusmentality.vercel.app` returns `404 DEPLOYMENT_NOT_FOUND`; workflow says Render. Confirm canonical production URL, active project/service, DNS, and deployed commit before external header review.
- **Secrets:** the 11 history matches require a local redacted scanner and owner-only triage. No values are in this report.
- **Cloudinary:** the code now uploads new sensitive tutor documents as authenticated assets, verifies applicant ownership of asset IDs, and issues five-minute signed links to authorized viewers. Existing assets uploaded with public `upload` delivery remain public until owner-side migration or re-upload; confirm access controls and migrate them in the Cloudinary account. No existing asset was requested, changed, or probed under this audit scope.
- **Onboarding identity:** confirm whether first-time students may self-select an institution or must be verified by an administrator; verify the intended process with the registrar/product owner.
- **Database:** verify provider/version, TLS enforcement, least-privilege app/migration roles, pooled connection URL and limits, restore test, and backup retention from private provider console.
- **Audit/Sentry:** apply the new audit migration; ensure the runtime role can insert but cannot update/delete; verify append-only triggers, event retention, alert rules, and Sentry project-side PII/retention settings. No production database or Sentry console was accessed.
- **Runtime/config:** verify Node runtime on Render, Vercel Preview/Production variables if Vercel is still used, Clerk cookie flags/bot protection, and environment separation. Repository does not show production values.
- **GitHub deployment:** configure required reviewers for the `production` environment, move `DATABASE_URL` and `RENDER_DEPLOY_HOOK_URL` into it, and remove repository/org-level duplicates. The workflow no longer uses the old Render API key/service ID; confirm they are unused before revoking them.
- **Rate limiting:** verify `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured in each production service; missing or unavailable Redis now fails closed. No credential values or live Redis were accessed.
- **Privacy/monitoring:** confirm DPC registration/applicability, lawful basis, international transfer approvals, Sentry retention/PII settings, alert rules, and data-subject request handling with privacy counsel/DPO.
- **Product roadmap:** Django integration and any payment/booking provider are not present in the repository; confirm owners and design before integrating.

## Phase 4 — Technical and product challenges

### Booking concurrency and state

**Problem:** Current `TutorRequest` records requests, not reserved time slots or confirmed sessions. If booking is added, two students could reserve the same tutor/time unless availability is made atomic.

**Options:**

1. **PostgreSQL reservation model (recommended):** Store tutor, slot, state, and idempotency key; enforce a unique `(tutorId, startsAt)` constraint and reserve in a transaction. Strong consistency and auditable state; requires schema and conflict UX.
2. **Redis distributed lock:** Low-latency coordination, but lock expiry/crash recovery is subtle and it cannot replace a database uniqueness constraint.
3. **Hosted scheduling provider:** Fast time-zone/availability features, but adds fees, data transfers, and vendor dependency.

**Recommendation:** Make PostgreSQL the source of truth, use a unique slot constraint and transactional state transitions, then add a provider only if product requirements justify it. Add idempotency for booking/payment webhooks; do not model bookings as mutable free-form requests.

### Serverless/runtime and database connections

**Problem:** Prisma uses a global client per process (`lib/prisma.ts:101-143`), which avoids recreating it per invocation, but serverless scale-out still creates multiple pools. The actual DB host/URL and production runtime are unknown.

**Options:** Managed PostgreSQL pooler (simple, preserves Prisma adapter); Prisma Accelerate/HTTP pooling (serverless-oriented, adds service cost); long-running API worker with bounded pool (predictable but changes operations).

**Recommendation:** Confirm the provider's pooled URL, TLS, per-instance pool size, and max connections; budget maximum concurrent instances × pool size against DB limits. Keep migrations on a separate least-privilege job and test cold-start/connection exhaustion without load testing production.

### Test coverage and security regression

**Problem:** 11 test files exist, mostly utility/component/auth helper tests; no route-handler integration tests were found for the major tenant/IDOR paths.

**Options:** Unit tests with mocked Prisma/Clerk (fast but can miss query scope); isolated PostgreSQL integration tests (higher fidelity and setup cost); Playwright against test deployment (realistic, slower and more operationally complex).

**Recommendation:** Keep unit tests for Zod, role hierarchy, and grade logic; add route integration tests against disposable PostgreSQL with two institutions and mocked Clerk identities; add a small Playwright smoke suite for sign-in, upload authorization, and headers.

### Slow mobile networks, data cost, and accessibility

**Problem:** Platform serves course media/PDFs, charts, chat, and a PWA. Zambia users may have constrained bandwidth/devices; this is a design constraint, not a measured performance result. No automated accessibility suite was found.

**Options:** A low-data mode (text-first, images/video on demand, reduced motion); aggressive offline caching of private content (works offline but increases stale-data and device privacy risk); server-rendered lightweight pages plus responsive AVIF/WebP and lazy-loaded media (good balance, requires measurement).

**Recommendation:** Default to text-first, responsive images, lazy media, small JS bundles, and explicit download controls; never cache private academic documents in a shared service-worker cache. Add keyboard/screen-reader checks, reduced-motion support, and automated axe/Playwright checks. Measure on throttled lab profiles, not production load tests.

### Privacy, retention, observability

**Problem:** NRC/academic documents and student records are high-impact personal data. Account anonymization and source-level audit/telemetry controls are now implemented, but live migration, retention, alerting, and provider settings still require owner verification. External providers include Cloudinary, Clerk, Google Docs Viewer, Sentry, and AI/email services.

**Options:** Structured append-only DB audit ledger plus alert rules (best accountability, schema/ops work); central structured logs with short retention (easier search, less durable); Sentry-only monitoring (low effort, insufficient as an admin-action audit trail).

**Recommendation:** Add a minimal audit ledger and a data inventory/retention schedule; redact identifiers and payloads from telemetry; document processor/subprocessor and cross-border transfer basis. Ask the Zambia Data Protection Commission/privacy counsel to confirm controller/processor registration and application of the Data Protection Act No. 3 of 2021 (especially lawful purpose, minimization, retention, rights, security, and transfers). Do not infer legal compliance from this source review.

### Django integration (planned; not in repository)

**Problem:** A second backend can create split identity, role, tenant, and progress records if both systems independently authorize or write the same data.

**Options:** Shared Clerk JWT validation in both backends (good SSO; requires identical issuer/audience/claim validation); central API owns all identity/authorization/data writes (strong consistency; Django feature work depends on API); dual-write/event replication (flexible but complex, eventual consistency, replay/ordering concerns).

**Recommendation:** Keep Clerk as the identity provider and one authoritative authorization/data API; define stable internal user/tenant IDs and explicit role claims; Django validates issuer/audience/signature and asks the authoritative service for authorization. Avoid dual-writing roles or student progress. If replication is required, use a transactional outbox, idempotent consumers, and reconciliation.

### Payments (not found in repository)

**Problem:** No payment provider, payment model, or payment endpoint was identified; payment is therefore not audited as an existing flow.

**Options:** Hosted checkout with provider webhooks (reduces card-data scope, provider dependency); mobile-money/payment aggregator (locally relevant but adds settlement/reconciliation complexity); manual/offline payment recording (simple initially, more reconciliation/fraud risk).

**Recommendation:** If payments are introduced, prefer hosted/tokenized checkout or an approved mobile-money aggregator; never store card credentials. Verify signed webhooks, idempotent ledger entries, refund/reconciliation workflows, and Zambia-specific obligations before launch.

## Phase 5 — Remediation roadmap

### Fix now — Critical/High

- [x] F-01: Existing role and institution checks verified; regression tests added.
- [x] F-02: Enforce tenant scope for `ADMIN` across helpers, assignment/tutor APIs, and server actions; remove assignment mass assignment and filter student submission responses.
- [x] F-03: Restrict bulk promotion by role hierarchy, self-target rule, tenant, batch size, and serializable transaction.
- [ ] F-04: Make tutor identity/academic assets private; stop exposing public URLs; review already-uploaded assets and rotate/restrict them.
- [x] F-05: Upgrade Next.js/Sentry, apply compatible transitive fixes, preserve Prisma v7, and verify both audits report zero.

### This week

- [x] F-06: Removed client-controlled proxy bypass and added protected validation/rate limits to public subscription handling.
- [x] F-07: Make onboarding state one-way.
- [x] F-08: Scope announcements by institution and fail closed for unassigned users.
- [x] F-09: Anonymize account identifiers, retain approved academic/shared records, remove tutor identity assets, and make webhook cleanup idempotent and retryable.
- [x] F-10: Bind assessment submission to its attempt assessment and make submission conditional/transactional.
- [x] F-11: Align assessment, quiz, enrollment, and form-response route IDs with existing Clerk-ID foreign keys; preserve user-scoped legacy overrides.
- [x] F-12: Add strict tutor-request validation, distributed per-user limiting, production Redis fail-closed behavior, and a measured Server Action body limit.
- [ ] Confirm production hostname/service and verify headers on a healthy application response.

### This month

- [ ] F-13: Roll out nonce CSP in report-only mode, test Clerk/analytics, then enforce; remove script `unsafe-eval`/`unsafe-inline` where compatible.
- [ ] F-14: Configure required reviewers and environment-scoped DB/deploy-hook secrets; workflow code now uses placeholders, read-only permissions, and pinned action SHAs.
- [ ] F-15: Complete redacted history-secret triage and rotate confirmed credentials; verify Preview/Production separation.
- [x] F-16 code: Add append-only audit events, Sentry data scrubbing, and remove direct user context/replay.
- [ ] F-16 operations: Apply the migration, verify append-only DB grants/triggers, configure retention/alerts, confirm Sentry project settings, and define data-subject request tracking.
- [ ] Verify least-privilege database/migration roles, TLS, pooler sizing, backup retention, and a successful restore drill.
- [ ] Complete privacy inventory, processor/transfer review, retention schedule, and legal/DPC review.

### Backlog

- [ ] Design transactional tutor booking with unique slot constraints and explicit cancellation/refund state machine.
- [ ] Add low-data mode, private-content caching policy, and accessibility/performance budgets for slow-device profiles.
- [ ] Define Django integration contract and single source of truth for identity, roles, tenant membership, and academic records.
- [ ] If payments are planned, assess local payment options, fraud/reconciliation controls, and webhook idempotency before implementation.

### Hardening checklist

- [ ] Every route handler/server action derives identity from verified session and separately authorizes role, owner, and tenant.
- [ ] No client-provided `userId`, role, institution, ownership, or full Prisma model is trusted without allowlist and policy checks.
- [ ] Zod schemas cap body size, field lengths, arrays, numbers, dates, and enums; uploads validate actual file content and private delivery.
- [ ] Sensitive documents are authenticated, signed for least time, access logged, retained only as required, and deleted from DB and media storage.
- [ ] Rate limits are distributed, keyed by trusted identity/IP, monitored, and fail closed for abuse-sensitive routes.
- [ ] Clerk webhooks verify Svix signature, reject invalid/expired signatures, deduplicate event IDs, and return retryable failures for cleanup errors.
- [ ] CSP nonce, HSTS, frame protection, nosniff, Referrer-Policy, Permissions-Policy, and narrow CORS are verified on the live application.
- [ ] No production secrets enter pull-request tests/builds; history scan is clean; dependencies are patched and lockfile integrity checked.
- [ ] Database TLS, least privilege, pooling, indexes/uniques, retention/cascade design, backups, and restore are evidenced.
- [ ] Privacy notice covers PII categories, third parties, retention, user rights, and transfers; security/admin actions are auditable and monitored.

### Regression test plan

| Test group | Required cases / expected result |
|---|---|
| AuthN/AuthZ | Anonymous/ordinary student denied all admin routes and actions; correct role allowed; spoofed proxy marker does not bypass login; server actions enforce auth independent of UI. |
| IDOR/tenant | Student A cannot read/modify B's enrollment, attempt, tutor request, or progress. Admin A cannot read/update/delete institution B's tutors, assignments, submissions, or announcements. Super Admin behavior is tested separately. |
| Role escalation | Bulk promotion rejects self-promotion, hierarchy violations, cross-tenant IDs, null tenant, invalid role, duplicate/oversized input; no partial mutation. |
| Zod/input | Valid/min/max/boundary tests; malformed JSON, unknown fields, oversized arrays, invalid date, negative/NaN rates, and unapproved institution return 400/403 without DB writes. |
| Upload privacy | Wrong MIME/magic bytes, oversized file, unsupported type, unauthenticated upload, and cross-user document access are denied; authorized signed URL expires; delete removes test asset. |
| Assessment integrity | Attempt must belong to route assessment and current user; answer/submit works for legitimate owner; cross-assessment, replay, and concurrent duplicate submit cannot change grade. |
| Webhook/deletion | Invalid Svix signature rejected; duplicate event idempotent; blocked DB/media deletion returns retryable failure; successful retry removes or anonymizes data per policy. |
| Headers | On healthy production response, assert CSP, HSTS, frame-ancestors/X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy; check no permissive script keywords after CSP rollout and no credentialed wildcard CORS. |
| CI/supply chain | PR jobs only have disposable credentials and read-only token; check pinned action SHAs, clean `npm audit --omit=dev`, lockfile install, and migration compatibility. |

### Commands after approved fixes

Run the relevant regression tests for each finding-specific commit, then the project's CI equivalents:

```text
npm run lint
npx tsc --noEmit
npm run build
npm test
npm audit --omit=dev
```

The audit was initially read-only. User-approved remediation is being implemented on `security/hardening`, one finding per commit with the requested checks after each commit; code changes F-06 through F-16 are committed. F-13 browser enforcement, F-14 environment protection/secrets, F-15 history triage, and F-16 operational rollout remain pending.

## References

- Next.js installed docs: `node_modules/next/dist/docs/app/guides/content-security-policy.md`, `server-actions.md`, and `data-security.md`.
- Next.js November 2026 security release: <https://nextjs.org/blog/november-2026-security-release>.
- CVE-2025-29927 affected versions: <https://nvd.nist.gov/vuln/detail/CVE-2025-29927>.
- Cloudinary upload delivery defaults and authenticated assets: <https://cloudinary.com/documentation/upload_parameters> and <https://cloudinary.com/documentation/control_access_to_media>.
- PostgreSQL 19.0 release: <https://www.postgresql.org/about/news/postgresql-19-released-3449>.
- Node.js 26.13.1 LTS security release: <https://nodejs.org/en/blog/release/v26.13.1>.
- Zambia Data Protection Act No. 3 of 2021: <https://www.parliament.gov.zm/sites/default/files/documents/acts/Act%20No.%203%20The%20Data%20Protection%20Act%202021_0.pdf>; Data Protection Commission guidance: <https://www.dataprotection.gov.zm/faq>.
