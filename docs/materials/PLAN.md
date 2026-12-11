# Learning Materials: Architecture and Delivery Plan

## Goal and decisions

Build an institution-scoped learning-materials library with direct private uploads, role-aware publication and moderation, safe viewers, reader reports, and per-user history. New resources use a unified `Material` catalog; legacy past-paper, slide, and video records remain readable through the search compatibility layer and are not deleted or backfilled by this work.

Private Cloudflare R2 is the planned storage for new files. The browser uploads directly to R2 with short-lived signed multipart URLs; application routes never proxy file bodies. Cloudinary remains in use for existing assets. No R2 paid overages are permitted: credential issuance must stop when the shared free-tier headroom is unknown or exhausted. The application reserves configured storage bytes but does not read live Cloudflare request-operation usage; account-level operation headroom must be verified and monitored externally before uploads are enabled.

No scanner provider is approved or integrated. The owner chose to keep uploads disabled rather than send private student/institution materials to a community scanner or use a paid service. Do not configure a scanner provider merely to bypass this release gate.

## Role and visibility policy

| Role | Upload and publication | Scope |
|---|---|---|
| `STUDENT` | Course notes and past papers are `PENDING_REVIEW`; owner may edit or withdraw pending submissions. | Own institution and authorized course only. |
| `TUTOR` | A verified tutor may auto-publish only after a clean scan and confirmed assignment to the selected institution course/session. Otherwise the item remains pending or is denied. | Institution and course authorization are mandatory; verification does not replace either check. |
| `LECTURER` | Upload to authorized courses; publish after a clean scan; approve or reject student/tutor submissions for courses they own. | Own institution and course ownership. |
| `ADMIN` | Upload, moderate, manage categories, and perform bulk actions. | Own institution only; missing `institutionId` fails closed. |
| `SUPER_ADMIN` | Platform-wide public materials, moderation, takedowns, and quota settings. | Global access is explicit and separate from institution scope. |
| Anonymous | Read published `PUBLIC` resources only. | No access to private files or unscanned uploads. |

Visibility is `PUBLIC`, `INSTITUTION`, enrolled `COURSE`, `SELECTED_STUDENTS`, or uploader/admin-only `PRIVATE`. Material publication state (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED`, `UNPUBLISHED`, `ARCHIVED`) is independent of file security state (`QUARANTINED`, `SCANNING`, `CLEAN`, `INFECTED`, `ERROR`). Only a clean, completed file can be downloaded.

Initial conservative quota proposal (tune only within the free-tier guard):

| Role | Max file | Daily bytes |
|---|---:|---:|
| Student | 25 MiB | 100 MiB |
| Tutor | 100 MiB | 250 MiB |
| Lecturer | 100 MiB | 500 MiB |
| Admin | 250 MiB | 1 GiB |
| Super Admin | 500 MiB | 2 GiB |

Also cap file counts per day and stop issuing upload credentials if global storage/request headroom is unknown or exhausted. Monthly spend target is `$0`.

## Data model

Additive Prisma models: `Material`, versioned `MaterialFile`, tenant-scoped `Tag`/`MaterialTag`, selected-student assignments, `MaterialReport`, `MaterialBookmark`, `MaterialProgress`, aggregate `MaterialDownloadStat`, and `MaterialQuotaPolicy`. Tenant-bearing records carry `institutionId`; null is reserved for explicitly global Super Admin public materials. User relations reference `User.clerkId`, not the internal database ID. Index tenant, status, visibility, course, type, and time for scoped search and moderation.

Use soft deletion and replace-with-new-version; avoid destructive legacy backfills. On Clerk account deletion, retain approved shared materials with uploader identity cleared, and remove private or unapproved materials and their R2 objects. Audit security-sensitive actions using IDs only, never filenames or personal data.

## API surface

- `POST /api/materials/upload-intents`, `POST /api/materials/upload-intents/[id]/parts`, `POST /api/materials/upload-intents/[id]/complete`, and `DELETE /api/materials/upload-intents/[id]` manage signed direct multipart uploads.
- `POST /api/webhooks/material-scan` accepts signed, time-bounded, idempotent scanner results; scanner integration remains disabled until provider approval.
- `GET/POST /api/materials`, `GET/PATCH/DELETE /api/materials/[id]`, and `GET /api/materials/[id]/download` provide scoped catalog, contribution, update, and clean-file access.
- Material subroutes manage reports, bookmarks, and reader progress. Moderation routes provide scoped queues, approve/reject/unpublish/delete/visibility actions, reports, categories, and bulk actions.

Every handler independently checks Clerk identity, role, owner, institution, course enrollment/assignment, visibility, state, and clean scan status as applicable. Validate request bodies with strict bounded Zod schemas; use the Redis-backed fail-closed limiter for requests and daily byte/file quotas. Signed downloads expire after approximately five minutes and use `no-store`, `nosniff`, and safe `Content-Disposition` behavior.

## Storage and file safety

| Provider | Consideration | Decision |
|---|---|---|
| Cloudinary | Already integrated, but the free plan's raw-file limit is too small for general learning documents; keep it for existing assets. | Not selected for new general files. |
| Vercel Blob | Convenient, but the free included storage/transfer allowance and paid overages are less suitable for the hard `$0` cap. | Not selected. |
| Cloudflare R2 | 10 GB-month free storage, monthly operation allowances, and no internet egress charge; overages are billable. | Preferred, with a hard free-tier headroom stop. |
| AWS S3 | Region-priced storage, requests, and transfer; no single free allowance is guaranteed for this budget. | Not selected. |

Pricing and limits change; verify official terms before provisioning: [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 limits](https://developers.cloudflare.com/r2/platform/limits/), [Vercel pricing](https://vercel.com/pricing), [Cloudinary plans](https://cloudinary.com/pricing/compare-plans), and [S3 pricing](https://aws.amazon.com/s3/pricing/).

Allow only explicitly supported extension/MIME pairs, then validate file signatures after upload. Sanitize download names, set safe response headers, reject SVG unless strictly sanitized, and never server-fetch external URLs. Require a rights-to-share confirmation, display the copyright/takedown notice, offer reader reports, and perform duplicate detection without exposing cross-tenant existence.

## Viewing behavior

- PDF: in-browser `react-pdf` viewer with navigation, zoom, and lazy pages; download fallback.
- Office/ODF: external Office/Google viewing only for already-public files where supported; private files never go to those services and use signed download-only access.
- Images: responsive native preview; SVG only after sanitization. Audio/video: native controls; video supports poster, speed, resume, and low-data behavior.
- YouTube/Vimeo: allowlisted embeds. Text/Markdown/CSV: bounded sanitized preview with download fallback. Unsupported formats are download-only.
- External links are allowlisted and are not fetched by the server, preventing SSRF.

## Responsive and accessible behavior

| Viewport | Library and viewer | Contribution and moderation |
|---|---|---|
| 320px | Single-column cards; filters in a drawer; viewer toolbar fixed at the bottom. | One-column upload steps and stacked status/review cards. |
| 480px | Single column with scrollable filter chips. | Stacked metadata and per-card actions. |
| 768px | Two-column library; viewer details panel collapsible. | Queue/detail split and side-by-side upload queue/metadata. |
| 1024px | Persistent filter sidebar and 2–3 columns; viewer side panel. | Upload columns and sortable moderation tables. |
| 1440px+ | Three/four-column library and wide viewer canvas. | Full moderation/report dashboards; explicit Super Admin global controls. |

Provide keyboard operation, visible focus, semantic headings, labeled errors, live upload progress, adequate touch targets and contrast, dark mode, skeleton/empty states, lazy media, correct image `sizes`, and low-data mode without autoplay or high-bandwidth previews. The service worker must never cache private materials or signed downloads.

## Verification and release gates

Automated coverage includes role policy, ownership, tenant isolation, visibility, status transitions, quotas, audit events, scanner callbacks, filename/MIME/signature checks, duplicate handling, and storage failure. Include IDOR cases for student A versus B, institution A versus B, and anonymous versus private. Browser tests cover direct upload states, library filters, reports, responsive widths, keyboard behavior, axe checks, and cache exclusion.

Before production rollout:

1. Review the complete generated additive SQL before applying it; validate only against a disposable non-production PostgreSQL database. Never use the hosted production database for this check.
2. Verify the Vercel deployment has the R2 variables `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, and `CLOUDFLARE_R2_BUCKET`, without exposing their values. Confirm the storage bucket is private.
3. Keep `MATERIALS_UPLOADS_ENABLED` unset until the R2 bucket, storage allowance, and request-operation headroom are verified. Before enabling uploads, set `MATERIALS_R2_HEADROOM_BYTES` to a positive, conservative value that accounts for existing shared-account usage; update `MATERIALS_R2_HEADROOM_VERSION` only after prior reservations are reconciled. The byte reservation does not measure live request operations, and signed file URLs bypass application request counters, so keep uploads disabled if account-level operation monitoring is unavailable. Production daily quotas and storage reservations require `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Keep `MATERIALS_UPLOADS_ENABLED`, `MATERIAL_SCAN_PROVIDER`, `MATERIAL_SCAN_WEBHOOK_SECRET`, and `MATERIAL_SCAN_PIPELINE_READY` unset. The owner chose to defer provider integration; upload-intent creation, part URL signing, upload completion, and scan callbacks remain fail-closed. The existing webhook validates results but does not submit files to a scanner.
5. Run `npx tsc --noEmit`, `npm run build`, `npm test`, changed-file ESLint, and Playwright at 360, 768, 1280, and 1920px. Review the exact branch/commit and migration before merge; do not merge or deploy while these gates are unresolved.

Migration validation completed on 2026-12-08 against a disposable local PostgreSQL database: all nine migrations applied, and Prisma reported no schema diff after the explicit index-name mapping. Current scanner decision: keep uploads disabled. OPSWAT documents that private scanning requires a paid license and standard submissions may be shared ([official documentation](https://www.opswat.com/docs/mdcloud/operation/private-scanning-with-metadefender-cloud-apis)); VirusTotal limits its public API to non-commercial/academic use and its private scanning is paid ([official documentation](https://docs.virustotal.com/docs/difference-public-private)). No production service or database was called as part of this verification.