# A+ Mentality — UI Consistency & Mobile Audit

**Date:** 2026-12-14 · **App:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Clerk + Prisma/PostgreSQL
**Auditor role:** senior front-end QA / UI auditor. Everything below was verified by reading code
and by running the app (dev e2e server **and** production `next start` server) in Chromium via
Playwright. No Docker was used.

Deliverables named by the brief:

| File (full path) | Purpose |
|---|---|
| `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\playwright.config.ts` | Projects: Desktop 1440×900, Tablet 768×1024, Mobile 390×844, Mobile 360×640 |
| `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\tests\e2e\mobile-audit.spec.ts` | Screenshots + automated checks per route/role/viewport |
| `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\docs\ui-audit.md` | This report |

Setup actually run: `npm install`, `npm install -D eslint-plugin-jsx-a11y` (already present as a
transitive dep; now a direct devDependency), `npx playwright install chromium webkit`.

---

## 0. What could NOT be verified (explicit, not assumed)

These were **not** verified end-to-end in a browser, and nothing below should be read as claiming they pass:

1. **Authenticated dashboard interiors** (platform admin, institution admin, lecturer, tutor,
   student pages beyond their landing redirects). The Playwright dev server runs with
   `MATERIALS_E2E=1` (ClerkProvider bypassed, `DATABASE_URL` deliberately unreachable) and the
   production server runs with the local `.env.local` Clerk keys, under which Clerk's browser
   handshake loops (`ERR_TOO_MANY_REDIRECTS` on `/admin/users`; server log: *"Refreshing the
   session token resulted in an infinite redirect loop … keys do not match"*). There are no seeded
   test users/DB available to this harness. `tests/e2e/role-isolation.spec.ts` exists but requires a
   live Clerk Development instance + seeded Postgres and was **not** run to green. Dashboard mobile
   behaviour was therefore verified by (a) code inspection of `DashboardLayout`/`MobileTabBar`,
   (b) existing unit tests (`mobile-part-c.test.tsx`, `DashboardLayout.test.tsx`), and (c) the
   unauthenticated landing state of each role route. Treat interior pages as *code-reviewed, not
   browser-verified*. **(Superseded 2026-12-16: Phase 1 below unblocked this — all 5 roles
   sign in locally and every dashboard route is now browser-verified at 360×640.)**
2. **Real file upload** (R2 presigned multipart → scan → publish). Requires auth + DB + R2. The
   upload UI/validation/progress code was read and the *viewer* side was exercised with mocked APIs
   (see §5); the full upload round-trip was not executed.
3. **Lighthouse homepage score.** The homepage SSR waits on a remote pooled Postgres that times out
   from this network (~21 s TTFB here), so Lighthouse aborted with `NO_FCP`. Pricing page scores
   were obtained (§6).
4. **Real-device behaviour** (actual iOS Safari zoom, notched safe areas, Android back button).
   Emulated viewports only. Safe-area insets are present in code (5 sites) but not device-verified.

---

## Summary

| Area | Status | Open issues |
|---|---|---|
| Inventory & shared layout (§1) | Partial | 2 |
| Colour/type/spacing tokens (§2) | Partial | 4 |
| Raw HTML vs shadcn/ui, duplicate components (§2) | Partial after Phase 2 (primitives + migration done; Duplicates/confirm/selects remain) | 3 |
| Loading/empty/error states, toasts (§2) | Partial → toast fixed | 2 |
| Liquid glass (§3) | Pass after fixes | 1 |
| Mobile layout/navigation/touch (§4) | Partial | 3 |
| Materials upload & viewer (§5) | Partial (viewer verified; upload code-only) | 1 |
| Accessibility & quality gates (§6) | Partial | 4 |
| Test harness reliability | Pass after fixes | 0 |

**Issue counts:** Critical 0 open (2 found & fixed during audit) · High 0 open (6 found & fixed) ·
Medium 9 open · Low 6 open. All Critical/High issues found were fixed and re-verified (§7 checklist).

---

## 1. Inventory

### 1.1 Routes (`app/**/page.tsx` — 167 pages)

- **Public (root layout only):** `/`, `/about`, `/pricing`, `/blog`, `/blog/[slug]`, `/courses`,
  `/universities`, `/download`, `/search`, `/docs`, `/privacy-policy`, `/terms-of-service`,
  `/offline`, `/unauthorized`, `/ai-assistant`, `/join/[slug]`, `/onboarding`, `/dashboard` (redirect shim).
- **Auth (`app/(auth)/layout.tsx` → `AuthGlassShell`):** `/sign-in/[[...sign-in]]`, `/sign-up/[[...sign-up]]`.
- **Platform/institution admin (`app/(dashboard)/admin/`, layout → `DashboardLayout`):** dashboard,
  analytics, announcements, banners (+new/[id]/edit), blog (+new/[id]/edit), courses
  (+new/create/[courseId]/edit/modules/lessons), institutions (+[id]/edit), lecture-slides
  (+create/[id]/edit), lecturers (+new), lessons/[id]/edit, materials, monitoring (+users/[userId]),
  organizations, past-papers (+create/[id]/edit), programmes (+new/[id]), questions (+new/[id]/edit),
  quizzes (+create/[id]/submissions), assignments (+create/[id]/submissions), assessments
  (+new/[id]/analytics/grading), submissions, tests (+create/[id]/submissions), tutor-applications
  (+window/[id]), tutor-requests, tutors (+new/[id]), uploads (+[id]/tag), users, videos,
  settings, system-health.
- **Lecturer:** dashboard, courses (+new), videos, lecture-slides, past-papers, quizzes (+new), tests,
  assignments, grades, enrollments, announcements, materials/review, settings.
- **Tutor:** dashboard, requests, specialties, offerings, reviews, courses, announcements, videos,
  lecture-slides, past-papers, assignments, quizzes, tests, settings.
- **Student:** dashboard, announcements, courses (+[courseId]), find-tutor, tutors (+[id]), lessons
  (+[id]), books (+saved/[id]), materials (+[category]/[category]/[courseId]), videos (+[courseId]),
  lecture-slides (+[id]), past-papers, assessments (+[id]/embed/[id]/result), assignments (+[id]/result),
  quizzes (+[id]/result), tests (+[id]/result), results, ai, settings.
- **Shared dashboard routes:** `/assistant`, `/explore` (+[slug]/courses/[code]/programmes/[code]),
  `/profile`, `/apply-as-tutor` (+status), `/materials` (+[id], contribute, my-uploads).

### 1.2 Layouts (10)

`app/layout.tsx` (root), `app/(auth)/layout.tsx`, `app/(dashboard)/admin/layout.tsx`,
`…/lecturer/layout.tsx`, `…/tutor/layout.tsx`, `…/student/layout.tsx`, `…/materials/layout.tsx`,
`…/explore/layout.tsx`, `…/assistant/layout.tsx`, `…/profile/layout.tsx`.
All role layouts delegate to the shared `components/DashboardLayout.tsx` (sidebar + sticky header +
mobile drawer + `MobileTabBar`).

### 1.3 Pages NOT using the shared dashboard layout

- All public pages (by design — they render their own header/footer; several duplicate a
  header+footer instead of sharing one: `/blog`, `/universities`, homepage each hand-roll chrome).
- `/apply-as-tutor` and `/apply-as-tutor/status` — no route-segment layout; they rely on the
  `(dashboard)` group with **no** intermediate layout (root layout only). Flagged for consistency.
- `/sign-in`, `/sign-up` — intentionally use `AuthGlassShell`, not the dashboard shell. Correct.

### 1.4 Shared components

`components/ui/` (25 source files): `button`, `dropdown-menu`, `search-input`, `tooltip`,
`theme-toggle`, `sticky-banner`, `liquid-glass`, `portal`, `confirm-modal`, `brand-loading-animation`,
`LoadingSkeleton`, `animated-testimonials`, `world-map`, `academic-selector`, `data-select`,
`selects/{branch,course,faculty,institution,level,period,programme,question,student,tutor}-select`.
Note: there is **no** shadcn `input`, `select`, `table`, `dialog`, `sheet`, or `toast` primitive in
`components/ui/` — feedback relies on `sonner` directly.

`components/` (~140 feature files) includes `DashboardLayout`, `NotificationBell`, `mobile-tab-bar`,
`FileViewer`, `materials/{MaterialLibrary,MaterialViewer,UploadForm,UploadQueue,PdfViewer,…}`,
`responsive-table`, `EmptyState`, `PageHeader`, `course-card`, `CourseList`, etc. Full list was
enumerated by script; see git tree. Demo components (`liquid-glass-hero-demo`,
`liquid-glass-app-chrome-demo`, `sticky-banner-demo`, `world-map-demo`, `animated-testimonials-demo`)
are shipped in the repo; the hero demo is actually mounted on the homepage.

---

## 2. Consistency checks (code level)

Scan method: scripted regex walk over `app/`, `components/`, `lib/` (596 files, excl. tests/generated).

| Check | Result |
|---|---|
| Hardcoded hex `bg-[#…]` | **8 hits found, 5 fixed** (UI-010). Remaining 3 are the photographic hero scrim in `liquid-glass-hero-demo.tsx:33,51,53` (`#070b14`) — documented exception. |
| Mixed fonts | `app/globals.css:122` set body to Arial, overriding the Inter `--font-sans` token — **fixed**. `font-mono` uses are intentional (course codes, metrics). |
| Type scale | 49× `text-[10px]`/`text-[11px]` micro-labels (badges/section labels). Readable but off-scale; Low. |
| Spacing off 4px scale | 96 arbitrary-px hits, mostly deliberate `min-h-[44px]` touch targets. Card radius/padding is mixed (`rounded-lg/xl/2xl/3xl`, `p-4/p-5/p-6`) with no single card token — Medium, cosmetic. |
| Duplicate components | 3 course-card implementations (`course-card.tsx`, `CourseList.tsx` inline card, `dashboard/DashboardHome.tsx` inline card); 2 image-uploaders (`tutor-image-uploader`, `tutor-application/image-uploader`); multiple delete/withdraw buttons. Medium (UI-020). |
| Raw HTML vs shadcn | Raw `<button>` in 134 files, `<input>` 72, `<select>` 48, `<table>` 29 — but `components/ui` lacks Input/Select/Table/Dialog primitives, so most have no drop-in replacement yet. `Button` exists and is used inconsistently. Medium (UI-007). Plain `<img>` 12 hits, all with documented reasons (arbitrary hosts) except QR/avatar cases — acceptable. Tables: many raw tables are wrapped in `overflow-x-auto` containers; `ResponsiveTable` exists but is little-used. |
| Loading/empty/error | `Skeleton` in only 8 files; `EmptyState` in 3. Most lists hand-roll empty/error UI (present, but inconsistent). Materials library/viewer and dashboards have proper skeletons. Medium (UI-021). |
| Toasts/feedback | **70× native `alert()` across 32 files** mixed with `sonner` (26 files) — **fixed: all converted to `toast.error/success` (UI-002).** 25× native `confirm()` remain (UI-008). |
| Icons | All icons from `lucide-react` ✓ (0 other icon imports). Minor: emoji used as empty-state icons (`🔔` `NotificationBell.tsx`, `🔍` `DashboardLayout.tsx`). Low. |
| Dark mode | Systematic `dark:` variants in most components. Found and fixed missing dark variants on `BlogCard` and the homepage Latest-News heading block (UI-005). `BlogCard` previously rendered an always-white card in dark mode. |

## 3. Liquid glass audit

Every `backdrop-blur` / `backdrop-filter` / `LiquidGlass` use was inventoried (63 hits, 21 files):

- **Allowed (kept):** `LiquidGlass` pill chrome — mobile tab bar (`mobile-tab-bar.tsx:91`), homepage
  hero demo, app-chrome demo; small badges over photos (`blog-card.tsx:66`, `course-card.tsx:76`,
  `CourseList.tsx:116`); `FileViewer` iOS hint bar (`bg-background/95 backdrop-blur`, `FileViewer.tsx:159`).
- **Forbidden (fixed):** blur on dialog/drawer **scrims** in `confirm-modal.tsx:88`,
  `DashboardModals.tsx:40`, `DashboardLayout.tsx:1572` (mobile drawer scrim), and 5 admin
  submission/institution modals — all had their scrim blur removed; the dialog surfaces themselves
  were already solid `bg-card` + border. Notifications panel, dropdowns, sheets, toasts: solid ✓.
- **Fallbacks:** `globals.css:512-540` forces solid surfaces under `prefers-reduced-transparency`;
  `LiquidGlass` falls back to opaque `bg-card` in that mode and to static frosted blur on
  Safari/Firefox/reduced-motion (`liquid-glass.tsx:66-102,191-202`) ✓.
- **Contrast over glass:** tab-bar labels are `text-slate-950`/`dark:text-white` over 84%-opacity
  surfaces — axe found no violation on pages that include chrome (dashboard interiors not axe-scanned,
  see §0). Hero text sits over a dark scrim gradient; not machine-verified.
- **Notifications stacking (UI-001, High — fixed):** the panel was `sm:absolute` inside the sticky
  header (`z-30` stacking context) inside the `overflow-x-clip` dashboard column. On ≥640px it was
  trapped/clipped by those ancestors and could slide under page cards, the mobile tab bar (`z-[60]`)
  and the drawer (`z-50`). Fix: the panel now renders through `ClientPortal` to `<body>`, is
  `position:fixed` at every breakpoint (top-right under the header), `z-[70]`, solid `bg-card` +
  border, closes on Escape and outside-click (checking both bell and panel refs), and the bell gained
  `aria-expanded`/`aria-haspopup`. Covered by `mobile-part-c.test.tsx` (updated).

## 4. Mobile verification (browser runs)

Projects/viewports: Desktop 1440×900, Tablet 768×1024, Mobile 390×844, Mobile 360×640.
Per public route (14) + representative role routes (10) + touch-target scan + axe (`/`, `/pricing`,
`/about` × light/dark) at each viewport. Results after fixes:

| Viewport | Result |
|---|---|
| Mobile 360×640 | All public + role-landing tests pass; axe pass (both themes); viewer all formats pass (dev mode) |
| Mobile 390×844 | 23 pass; axe pass after label fix; `/universities` pass on rerun; `/admin/users` redirect loop (UI-015, env) |
| Tablet 768×1024 | 25 pass; axe label issue fixed in source, verified at 390 (same DOM) |
| Desktop 1440×900 | 24 pass; 1 transient `/pricing` goto timeout (passed at other viewports; not reproduced on rerun of axe which loads /pricing) |

Verified per route: no horizontal body scroll (`scrollWidth ≤ clientWidth`), viewport meta present
(`width=device-width, initialScale=1, maximumScale=5, viewportFit:'cover'`), inputs ≥16px under
768px (enforced globally in `globals.css`), screenshots saved (§8).

Navigation (code + unit-verified, not authenticated-browser-verified — §0): sidebar collapses below
`lg` to a drawer (`DashboardSidebar mobile`, `role=dialog`, `aria-modal`, Escape + overlay close,
body scroll-lock) **plus** a role-specific bottom `MobileTabBar` (LiquidGlass pill, ≥48px targets,
safe-area inset). The drawer does **not** trap focus (no focus trap implementation — keyboard users
can tab behind it); menu button is 44×44 in the sticky header, thumb-reachable. Medium (UI-009b).

Touch targets: automated scan of the homepage found 20–27 sub-44px elements per viewport.
After fixes (cookie-consent buttons, download-banner dismiss/APK link, newsletter input/submit →
44px), the remainder are mostly inline text links (footer links 15–20px tall, blog-card
“Read more/Source” inline links — WCAG 2.5.8 inline exception arguably applies), the 32px-tall
logo links, the sr-only skip link, and two genuinely small icon toggles (“Show Degree
Classification” 32×10, “Show Grade Bands” 10×10 at `HomePageClient.tsx:207,215`). Medium (UI-009).

Tables/forms/modals/images (code): `ResponsiveTable` switches to cards <md where used; raw tables
sit in `overflow-x-auto` wrappers in most admin pages (not all browser-verified — §0). Forms use
visible labels + inline `role=alert` errors in the materials flow. Modals: `ConfirmModal` is
portaled, `max-w-md`, padded `p-4` wrapper, internal close button (now 44×44); custom
`fixed inset-0 … p-4` modals in admin pages fit width but were not all exercised. Images:
`next/image` with `sizes` in `MaterialViewer`; blog/course thumbs intentionally plain `<img>`
(arbitrary hosts) with `loading=lazy`. Full-height layouts use `100dvh` after fixes (UI-019);
safe-area insets: tab bar, cookie modal, dashboard main padding, mobile drawer footer, AI assistant.

## 5. Materials upload & viewer

- **Allowed types** (`lib/materials/schemas.ts:23-47`): pdf, doc/docx, xls/xlsx, ppt/pptx, odt/ods/odp,
  jpg/jpeg/png/webp/gif, mp4/webm, mp3/m4a/wav, txt/md/csv. Magic-byte validation server-side.
- **Upload UI** (`UploadForm` + `UploadQueue`): programme/course/year/week selection (course required
  for student/tutor/lecturer; programme only when no course and not global admin; semester is *not*
  a field — week is), labels visible, 16px mobile inputs, inline `role=alert` errors, sticky
  bottom upload bar on mobile (`UploadQueue.tsx:371`), per-file progress bars, retry/cancel/remove,
  accept-attribute filtering. **Not executed end-to-end** (needs auth/DB/R2 — §0).
- **Viewer** (`MaterialViewer`, Playwright-verified at 360/390/768/Desktop with mocked APIs):
  PDF → `PdfViewer` (page prev/next, zoom 75–200%, scrolls inside its own `overflow-x-auto`);
  image → `next/image` `object-contain` with `sizes`; video → `VideoPlayer`; audio → native
  `<audio controls>`; txt/md → `<pre>` preview (≤256KB); csv → scrollable table region;
  **docx/pptx/xlsx/odt/exe/unsupported → download-only panel with a ≥44px Download button**
  (by design: never sent to an external viewer). All 9 probed formats: no horizontal scroll,
  Download always offered, screenshots saved. The legacy `components/FileViewer.tsx` (Google Docs
  viewer for PDFs) is a second, divergent viewer used by older flows — Medium duplication (UI-020).

## 6. Accessibility & quality gates

- **axe-core** (latest run, Mobile 390): `/` light+dark — 1 moderate `heading-order` only;
  `/pricing` light+dark — clean; `/about` light+dark — clean. Materials library/dialog axe specs
  pass in dev mode. Fixed during audit: serious `color-contrast` ×4 (BlogCard meta slate-400 →
  slate-500; subscribe/pricing `bg-blue-500` white text → `bg-blue-600`; Latest-News block missing
  `dark:` variants) and serious `label-content-name-mismatch` ×5 (university-card aria-labels).
  Remaining: `heading-order` (moderate) on the homepage features section; homepage has no `<main>`
  landmark (root wraps content in `div#main-content` — UI-013/014).
- **Keyboard/focus:** skip-link present; focus-visible rings on shared buttons/inputs; icon-only
  buttons generally labelled (198 `aria-label` sites). Not systematically keyboard-walked.
- **Reduced motion:** global CSS kill-switch existed, but JS-driven `motion/react` springs ignored
  it in `HomePageClient`, `animated-testimonials`, `world-map`, `sticky-banner`. Fixed globally with
  `<MotionConfig reducedMotion="user">` in `app/providers.tsx` (UI-018).
- **`npm run lint`:** 923 problems (**742 errors, 181 warnings**) — same error count as the
  pre-audit baseline (919 = 742e/177w); zero findings in files changed by this audit. `jsx-a11y`
  warn-subset wired into `eslint.config.mjs` (plugin already registered by eslint-config-next;
  subset rules currently produce no new warnings).
- **`npx tsc --noEmit`:** pass (exit 0).
- **`npm run build`:** pass (`prisma generate && next build --webpack`, all routes compiled).
- **Lighthouse (mobile, production build):** `/pricing` — Performance **66**, Accessibility **100**,
  Best Practices **73** (FCP/LCP 2.4s, CLS 0, TBT 1,280ms; fails incl. errors-in-console, redirects,
  third-party-cookies, unused-javascript, render-blocking). Homepage: **could not complete**
  (`NO_FCP`) because SSR waited ~21s on DB connection timeouts in this environment.

## 7. Issues register

Severity key: Critical = blocks core mobile use; High = serious a11y/consistency failure;
Medium = degraded consistency; Low = polish. “Fixed” = changed in this audit and re-verified.

| ID | Sev | Page/role · viewport | Location | Problem → Fix |
|---|---|---|---|---|
| UI-001 | **High** | All dashboards · ≥640px | `components/NotificationBell.tsx:243` (panel), `components/DashboardLayout.tsx:1017` | Notifications panel trapped in sticky-header (`z-30`) + `overflow-x-clip` ancestors; hidden/clipped under cards, tab bar (`z-60`), drawer (`z-50`). → **Fixed:** portal to `<body>`, fixed top-right, `z-[70]`, solid bg, Escape/outside-click, `aria-expanded`. Test updated. |
| UI-002 | **High** | 32 files, all roles · all | e.g. `components/CreateCourseForm.tsx:202`, `app/(dashboard)/admin/uploads/page.tsx:106` | 70 native `alert()` calls mixed with sonner toasts; blocks thread, unstyleable, no dark mode. → **Fixed:** codemod to `toast.error` (+2 success sites to `toast.success`), sonner imports added. |
| UI-003 | **High** | `/blog` · all | `app/blog/page.tsx:74-76` | `<Link><Logo/></Link>` → nested `<a>` (Logo renders its own Link) → invalid HTML, React hydration error #418 on every load. → **Fixed:** render `<Logo/>` directly. Verified: /blog test passes, no page errors. |
| UI-004 | **High** | `/blog` (public) · all | `app/blog/page.tsx:29-54` | Uncaught Prisma queries → 500 whenever DB is unreachable (homepage already caught this). → **Fixed:** try/catch degrading to empty state + university filter hidden. |
| UI-005 | **High** | `/`, `/pricing`, `/blog` · all, both themes | `blog-card.tsx:80`, `HomePageClient.tsx:1237,1139-1149`, `PricingClient.tsx:116,243` | Axe *serious* colour-contrast: slate-400 meta (~2.9:1), white on `bg-blue-500` (~3.7:1), Latest-News block missing `dark:` variants (exposed by tokenising its bg), `BlogCard` always-white in dark mode; plus *serious* `label-content-name-mismatch` ×5 on university cards. → **Fixed:** slate-500, `bg-blue-600`, dark variants, card dark theme, aria-label removed (name from content). Axe now clean except moderate heading-order. |
| UI-006 | **High** | Test harness · all | `playwright.config.ts`, `next.config.ts:14` | Dev server pinned to single-stack `127.0.0.1`/`localhost` broke Next's internal proxy (30s→500) and, via `allowedDevOrigins`, silently killed client hydration in e2e (effects never fired; materials specs hung). → **Fixed:** dual-stack default bind + `allowedDevOrigins:['127.0.0.1']` + 127.0.0.1 baseURL + 30s expect timeout. Materials/viewer/search specs pass in dev. |
| UI-007 | Medium | App-wide | 134 files `<button>`, 72 `<input>`, 48 `<select>`, 29 `<table>` | Raw elements where shadcn exists (`Button`); no Input/Select/Table/Dialog primitives exist to migrate to. → Recommended: add `ui/input`, `ui/select`, `ui/table`, `ui/dialog` (Radix) and migrate page-by-page; do not mass-rewrite blindly. |
| UI-008 | Medium | 25 sites, admin/student | `DeleteButton.tsx:28`, `QuizSubmitButton.tsx:30`, `assessment-runner.tsx:124`, … | Native `confirm()` alongside the proper `ConfirmModal`. → **Fixed (2026-12-17, `fix/ui-008-confirm-modal`):** all 25 sites / 22 files migrated to `ConfirmModal` (pending-target pattern, as in `CourseList`); zero `confirm(` left in `*.ts(x)`. Banners/questions deletes moved from server-action forms (where `confirm()` cannot exist) to new client `DeleteBannerButton`/`DeleteQuestionButton`; the assessment-runner timer auto-submit now bypasses the modal. Regression tests in `components/__tests__/confirm-migration.test.tsx`. |
| UI-009 | Medium | Homepage · 360–1440 | `HomePageClient.tsx:207,215` toggles 32×10 / 10×10; footer inline links 15–20px; logo 32px tall | Sub-44px touch targets (20–27 measured per viewport; cookie/banner/newsletter fixed to 44px). → Recommended: pad footer/icon links to `min-h-11`, enlarge the two grading toggles. (UI-009b: mobile drawer has no focus trap.) |
| UI-010 | Medium | Public/auth | `liquid-glass-hero-demo.tsx:33,51,53` (`#070b14` ×3), `auth-glass-shell.tsx:126` inline `#dbe4f0` dot-grid | Remaining hardcoded hex outside tokens. The 5 `bg-[#F8FAFC]`/`dark:bg-[#0a0a0a]` sites were **fixed** to `bg-background`. Hero scrim is a documented photographic exception; dot-grid → CSS var recommended. |
| UI-011 | Low | App-wide | `globals.css:122` (fixed), 49× `text-[10px/11px]` | Body font silently Arial over the Inter token (**fixed** to Inter). Micro-label sizes remain off-scale. |
| UI-012 | Low | App-wide | 96 arbitrary-px utilities | Mostly deliberate `min-h-[44px]`; chart heights/`max-w-[200px]` arbitrary. Card radius/padding has no token (lg/xl/2xl/3xl, p-4/5/6 mixed). → Recommended: `--radius-card`/`--card-padding` tokens. |
| UI-013 | Medium | Homepage · all | `HomePageClient` features section | Axe moderate `heading-order` (h3 before h2 sequence) in both themes, all viewports. → Recommended: demote feature-card headings to `<p>` styled bold, or reorder outline. |
| UI-014 | Medium | Public pages | `app/layout.tsx:75` (`div#main-content`) | No `<main>` landmark on homepage/public pages (axe `include('main')` finds nothing); a naive `<main>` at root would nest inside dashboard pages' own `<main>`. → Recommended: move landmark into public-page shells. Related: `ThemeToggle` `useAuth()` crashes when ClerkProvider is bypassed (e2e dev mode sign-in 500) — e2e-only, but guard with a mounted/context check recommended. |
| UI-015 | Medium | Auth (local env) | `.env.local` Clerk key pair; `proxy.ts` handshake | Browser handshake-loops on protected routes (`/admin/users` → `ERR_TOO_MANY_REDIRECTS`) while curl shows a single 307; server logs “keys do not match”. Suspected local pk/sk instance mismatch. → Action: verify the key pair in Clerk Dashboard; until then authenticated interiors **cannot be browser-verified locally** (§0). |
| UI-016 | Medium | `/pricing`, homepage | Lighthouse | Perf 66 / BP 73 (pricing); homepage NO_FCP under slow DB. → Recommended: reduce JS (unused-javascript, bootup), defer third parties, address console errors/redirects flagged by Lighthouse; homepage latest-news query should have a short timeout so SSR never blocks paint for ~20s. |
| UI-017 | Low | Glass surfaces | `liquid-glass.tsx`, `globals.css:490-540` | Glass usage is now compliant (no glass on dialogs/menus/toasts/notifications; scrims solid). Contrast *over* the photographic hero and tab-bar-over-content was not machine-verified on dashboard interiors. |
| UI-018 | Low | Homepage etc. | `HomePageClient`, `animated-testimonials`, `world-map`, `sticky-banner` | JS animations ignored `prefers-reduced-motion`. → **Fixed:** `<MotionConfig reducedMotion="user">` in providers. |
| UI-019 | Low | Auth, universities | `auth-glass-shell.tsx:120` (`min-h-screen`), `universities-directory.tsx:510` (`calc(100vh…)`) | 100vh instead of dvh on mobile browser chrome. → **Fixed:** `min-h-dvh`, `calc(100dvh-8rem)`. (The card's `h-[70vh]` mobile map height was left — a sized map viewport, not full-height layout.) |
| UI-020 | Medium | App-wide | `course-card.tsx` vs `CourseList.tsx` vs `DashboardHome.tsx`; `FileViewer.tsx` vs `materials/MaterialViewer.tsx`; `tutor-image-uploader.tsx` vs `tutor-application/image-uploader.tsx` | Near-duplicate components with divergent styles/behaviour (two file viewers!). → Recommended: consolidate on `CourseCard`, `MaterialViewer`, one image-uploader; delete demo components from production bundles. |
| UI-021 | Medium | List pages | `Skeleton` in 8 files, `EmptyState` in 3 | Loading/empty/error patterns hand-rolled per page. Materials library/dashboard do it well; many admin lists show text-only “No data”. → Recommended: adopt `LoadingSkeleton`/`EmptyState` (or a list-state wrapper) in data tables. |
| UI-022 | Low | Misc | `NotificationBell.tsx:266` `🔔`, `DashboardLayout.tsx:1076` `🔍` | Emoji as icons while everything else is lucide. → Replace with lucide `Bell`/`Search` in a muted circle. |

### Screenshot index (`tests/e2e/screenshots/`, 126 files)

Generated by `tests/e2e/mobile-audit.spec.ts` into per-project folders
(`Desktop-1440x900/`, `Tablet-768x1024/`, `Mobile-390x844/`, `Mobile-360x640/`), each containing:
`home`, `about`, `pricing`, `blog`, `courses`, `universities`, `download`, `search`, `docs`,
`privacy-policy`, `terms-of-service`, `offline`, `unauthorized`, `ai-assistant`,
`platform-admin-SUPER-ADMIN-admin`, `institution-admin-ADMIN-admin-users`, `lecturer-lecturer`,
`tutor-tutor`, `student-student`, `student-student-courses`, `materials-library-materials`,
`materials-contribute-materials-contribute`, `auth-sign-in`, `auth-sign-up`
(plus `light`/`dark` axe captures and, in the dev-mode projects, all 9
`viewer-{notes-pdf,diagram-png,lecture-mp4,lecture-mp3,notes-docx,slides-pptx,grades-xlsx,setup-exe,notes-txt}.png`).
Full filenames are under `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\tests\e2e\screenshots\`.

## Phase 1 follow-up (2026-12-14 → completed 2026-12-16) — auth verification: DONE

**Result (2026-12-16):** local PG password supplied, `aplusmentality_test` migrated + seeded.
All 5 roles sign in locally via Clerk tickets (pk/sk pairing **proven good** — UI-015 root cause
was flaky Clerk CDN/DNS timeouts from this machine, not mismatched keys). Full 360×640 sweep:
**128 passed / 6 failed / 456 skipped** (skips = other roles' routes per project). The 6 failures:
3 dev-server connection flakes (`ERR_CONNECTION_RESET` during cold compiles) and 3 real hydration
mismatches — `/assistant` (×2 roles, `FloatingChatInput` voice-button `type` from a `useState`
initializer vs SSR; fixed with `useSyncExternalStore`) and `/admin/organizations` (fixed by the
same `useSyncExternalStore` mount-gate for Clerk components in `DashboardLayout`). Targeted rerun
of all 6: **14 passed** (incl. setup). Drawer focus-trap + focus-return (UI-009b interim),
notifications topmost (UI-001), and axe light+dark on every role home all pass; axe also surfaced
and got fixed: sign-in tab contrast 4.34:1 (UI-005 follow-up, `text-slate-500→600` on
`bg-slate-100`) and color-only links in `CookieConsentModal` (now underlined). Harness hardening
from the first (network-killed) run: location-based console filtering (Vercel `script.js` 404s),
sign-in-bounce assertions before screenshots, cookie consent pre-seeded in `auth.setup.ts`,
hard chrome requirement before axe. Screenshots: `tests/e2e/screenshots-authed/` (360 sweep
regenerated clean; 390/768 sets predate the network drop and should be regenerated before
citing). Remaining knowns: sub-44px targets are now annotated per route (e.g. header logo
130×32, quick-action links 28px tall, 36×36 icon buttons on `/admin/courses`); 390/768 viewport
projects not yet re-run green. Acceptance ("all 5 roles sign in locally") **met**.

Branch: `fix/ui-audit-followup` (baseline audit committed as `c464be6`).

**Clerk diagnosis (UI-015), prefixes only:**
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_dG91…` (len 60) → frontend domain `touched-hedgehog-43.clerk.accounts.dev`.
- `CLERK_SECRET_KEY=sk_test_fTrR…` (len 50) → Backend API `GET /v1/users?limit=1` = **200** (valid, dev instance).
- All 5 e2e test users (`user_3NK8…` from `prisma/seed-test-roles.ts`) resolve **200** with the secret key's instance — ticket creation will target the correct users.
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `SIGN_UP_URL=/sign-up` — match real routes (`app/(auth)/…`, proxies public in `proxy.ts:15-16`).
- Same-instance pairing pk↔sk is **not yet proven** (Frontend-API fetches from Node timed out; network to the frontend domain is flaky here). Root-cause hypothesis for the earlier loop: a *combination* of flaky frontend-API/DNS timeouts from this machine (server logs showed `ConnectTimeoutError` to Clerk) with the harness aborting Clerk CDN requests. The ticket-based `auth.setup.ts` will prove/disprove the pairing empirically once a DB exists. If it fails: copy **both** `pk_test_…` and `sk_test_…` from Clerk Dashboard → your dev instance → API Keys (same instance/environment) into `.env.local`; do not mix instances.
- `.env` `DATABASE_URL` = `pooled.db.prisma.io:5432/postgres` (remote pooled — **not** touched). Local Postgres 17 is listening on 5432 but requires a password that was not available to the agent (guesses failed). **User chose "local PG, I'll give password" — password still pending at time of writing.**

**Created for Phase 1 (code complete, not yet run against a DB):**
- `prisma/seed.ts` — production guard added (refuses neon.tech/supabase.co/vercel/NODE_ENV=production unless `ALLOW_SEED=1`); idempotent upserts of E2E role users from `E2E_<ROLE>_CLERK_ID` env (skipped+logged if unset), one E2E course, 2 published materials, linked to UNZA + BSC-CS programme. Existing catalog seeding preserved.
- `.env.test.example`, `tests/e2e/global.setup.ts` (`clerkSetup()`), `tests/e2e/auth.setup.ts` (ticket sign-in via `clerk.signIn({emailAddress})` → `tests/e2e/.auth/<role>.json`)
- `tests/e2e/mobile-audit-authed.spec.ts` — per-role routes; asserts no h-scroll, console/page errors, sub-44 list, drawer focus/Escape/overlay, notifications topmost+in-viewport, axe light/dark; screenshots to `tests/e2e/screenshots-authed/`
- `playwright.config.ts` — `E2E_AUTHD=1` mode: setup project + 15 authed projects (5 roles × 360/390/768) with storage states, local-test-DB webServer env; default public/materials mode unchanged
- `.gitignore` (`tests/e2e/.auth/`, `.env.test`), `package.json` (`test:e2e:authed`; `db:seed`/`prisma.seed` already existed)
- Tooling: `@clerk/testing`, `dotenv`, `tsx` installed as devDependencies.

**Verification (2026-12-16):** `tsc` pass · unit tests (`DashboardLayout`, `mobile-part-c`, assistant) pass · authed sweep + targeted rerun above. 390/768 projects and a full `npm run test:e2e:authed` remain to be run green.

## Phase 2 follow-up (2026-12-16) — shared primitives + token migration: DONE

**Scope:** UI-007's recommended fix (add the missing primitives, then migrate), plus the token
groundwork from UI-010/011/012. ~300 files migrated; legacy utility CSS (`.card`, `.btn-primary`,
`.badge-*`, `.table-*`, `.sidebar-*`, `.navbar`, `.dropdown`, `.modal-*` and the
`.dashboard-content` shadow hack) deleted from `app/globals.css`.

- **New primitives in `components/ui/`:** `input`, `textarea`, `label`, `field` (label + helper +
  error wiring), `card`, `badge`, `alert`, `dialog` (+`DialogHeader/Body/Footer`; also fixes
  scrim/focus/scroll-lock centrally), `skeleton`, `spinner`, `empty-state`, `page-shell`
  (`PageHeader` + `max-w-page/wide/narrow/prose` containers). `ConfirmModal` rewritten on top of
  `Dialog`; `chart-palette.ts` centralises chart colours in `lib/`. Covered by
  `components/ui/__tests__/primitives.test.tsx`.
- **Tokens (`app/globals.css`):** extended semantic set (`--primary-foreground`, `--secondary`,
  `--popover`, `--card-foreground`, `--ring`, `--success/--warning/--info`(+bg), `--chart-grid/axis`),
  radius scale (`--radius-control/card/modal/panel`), elevation (`--shadow-card/popover`), type
  scale (`text-display/h1/h2/h3/body/caption`), container widths. Existing `rounded-*` defaults
  deliberately unchanged until pages migrate onto the semantic names.
- **Raw-element counts (whole app):** `<button>` 134 files → 15 files / 27 uses (mostly tabs,
  backdrop dismiss, icon toggles); `<input>` 72 → 22 (hidden/file/checkbox + `profile-view`
  disabled field); `<textarea>` → 0 (all via the primitive); `<select>` 48 → 19, concentrated in
  `DashboardModals`, `components/materials/*` and `ProgrammeTreeClient` — there is still no
  `ui/select` primitive (existing `DataSelect` is the custom replacement where used), so these
  stay native-but-token-styled for now. `DashboardHome` still uses local `primaryBtn/outlineBtn`
  class strings for its modal triggers.
- **UI-008 (native `confirm()`) NOT done at Phase 2:** ~22 sites / 20 files remained (e.g. `DeleteButton`,
  `QuizSubmitButton`, `assessment-runner`, admin delete buttons). **Done 2026-12-17** on
  `fix/ui-008-confirm-modal`: all 25 sites migrated to `ConfirmModal`; banners/questions server-action
  `confirm()` calls (broken server-side) replaced by client delete buttons calling the same server
  actions; runner auto-submit bypasses the confirmation. Verified: `tsc` clean, 624 unit tests pass
  (618 + 6 new regression tests), production build pass, no new lint findings in touched files.

**Verification (2026-12-16, Mobile 360×640 unless noted):**
- `npx tsc --noEmit` pass · unit tests **618 passed / 1 skipped** (97 files) · `npm run build` pass.
  One build-only break found & fixed: codemod placed an import above `'use client'` in
  `step-9-statement.tsx` (tsc does not catch directive order; webpack does).
- `npm run lint`: **742 errors (= pre-audit baseline exactly)**, 188 warnings (baseline 181;
  no materially new findings — the delta is unused-import noise in already-dirty files).
- E2E public sweep vs production server (`UI_AUDIT_REUSE=1`): **26 passed / 1 failed**. The
  failure is the material-viewer test, which is a dev-mode (`MATERIALS_E2E`) suite — against
  prod it lands on the dashboard error boundary unauthenticated. In dev mode it passes
  (2.2 min, all 9 formats), as do `materials.spec.ts` + `materials-accessibility.spec.ts` (4/4).
  `/` 500s in dev-e2e mode from the pre-existing UI-014 `useUser()`-outside-`ClerkProvider`
  issue (present at HEAD; `providers.tsx` untouched by Phase 2) — hence verifying publics
  against prod, as in Phase 1.
- **Axe regressions found by the sweep, all fixed & re-verified** (this is what the sweep is for):
  1. `text-gray-400 → text-muted-foreground` tokenisation inside always-dark surfaces broke
     light-theme contrast (~3:1 on `bg-neutral-950`): homepage footer + `AppFooter` (32 sites)
     and the pricing CTA panel on `bg-gray-900` now use fixed `text-neutral-400`. Theme-aware
     surfaces (`bg-white dark:bg-neutral-950`, `bg-muted dark:bg-neutral-950`) were unaffected.
  2. Dark `--primary-foreground` was `#ffffff`: white on dark `--primary` `#3b82f6` is 3.66:1.
     Phase 1 had hardcoded `bg-blue-600` on homepage/pricing CTAs; Phase 2 tokenised them to
     `bg-primary`. Fixed properly: dark `--primary-foreground` → `#0f172a` (~5:1 on `#3b82f6`,
     also repairs the shared `Button` default variant in dark mode app-wide) and 14 hardcoded
     `bg-primary text-white` sites (Logo badge, `/about`, pricing ×3, `apk-download`,
     `HomePageClient` ×8) now use `text-primary-foreground`. `DownloadBanner` intentionally
     keeps `text-white` (its `dark:bg-blue-700` override makes white correct).
  - After fixes, axe on `/`, `/pricing`, `/about` × light/dark at 360: clean except the
    pre-existing moderate `heading-order` on `/` (UI-013).

**Screenshots:** `tests/e2e/screenshots/Mobile-360x640/` regenerated post-migration (committed).
`tests/e2e/screenshots-authed/` (359 PNGs, 12.6 MB, incl. stale 390/768 sets from Phase 1) is
now gitignored rather than committed — regenerate with `npm run test:e2e:authed` when needed.

**Landing-page follow-up (same day, commit after Phase 2):** the homepage still carried
UI-009/UI-013/UI-014 items; all small ones fixed and re-verified at 360 (axe `/` now fully
clean incl. heading-order; touch-target scan 27 → 3, the remainder being the sr-only skip
link and the two inline sentence links in `CookieConsentModal`, both documented exceptions):
dead `bg-muted0` class on the C+/C grade chips + legend dot (pre-existing typo: transparent
bg, white text — chips now `bg-muted text-foreground`); Four Pillars `<h3>`s demoted to `<p>`
(they preceded any `<h2>` — UI-013 resolved; the hero `<h1>` lives in
`liquid-glass-hero-demo.tsx`); homepage wrapped in a real `<main>` in `app/page.tsx`
(UI-014 resolved for `/`; other public pages still rely on `div#main-content`); grading
carousel dots rebuilt as 44px buttons with a visual dot span (was 10px tall); footer social
icons, logo links (`Logo` + homepage footer), footer/blog links padded to `min-h-11`;
newsletter ✅ emoji → lucide `CheckCircle`. Shared `AppFooter` links got the same padding.

**Issue deltas:** UI-007 **largely resolved** (primitives exist; most raw elements migrated —
native `<select>` clusters remain; `confirm()` resolved 2026-12-17). UI-010/UI-012 **partially resolved** (tokens
exist; remaining hardcoded hex is the documented hero scrim + `chart-palette` is now the single
chart source). UI-021 **partially resolved** (`Skeleton`/`Spinner`/`EmptyState` primitives exist
and are adopted in migrated pages; a full sweep of hand-rolled empty states is still open).

## 8. Final checklist

**Mobile fully implemented: No.**

Blocking items:
1. Authenticated dashboard interiors were not browser-verified at any mobile viewport
   (Clerk handshake/key-pair issue locally; no seeded e2e users) — UI-015, §0. Mobile nav code and
   unit tests are in place, but “verified” cannot be claimed.
2. Remaining sub-44px touch targets on the homepage footer/inline links and two grading toggles — UI-009.
3. ~~shadcn migration incomplete (no Input/Select/Table/Dialog primitives; raw elements throughout)~~
   — Phase 2 (above) added Input/Textarea/Label/Field/Card/Badge/Alert/Dialog/Skeleton/Spinner/
   EmptyState/PageShell and migrated ~300 files; still no `ui/select` primitive (19 native
   `<select>` remain, token-styled). ~~Native `confirm()` dialogs — UI-008~~ **resolved 2026-12-17**
   (all 25 sites on `ConfirmModal`; see UI-008 row).
4. Duplicate course-card/file-viewer/uploader components — UI-020.
5. ~~Homepage heading-order + missing `<main>` landmark~~ — fixed for `/` in the landing
   follow-up (above); other public pages still lack a `<main>` landmark — UI-014 (remainder).
6. Lighthouse performance 66 (pricing) and homepage paint blocked by slow DB-backed SSR in this
   environment — UI-016.

Everything classified Critical/High in this audit was fixed and re-run (Playwright mobile-audit +
materials suites, axe, unit tests, `tsc`, production build).

## 9. Files created or changed

Created:
- `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\tests\e2e\mobile-audit.spec.ts`
- `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\docs\ui-audit.md`
- `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\tests\e2e\screenshots\…` (126 PNGs)

Changed (fixes in §7):
- `…\playwright.config.ts` — 4 viewport projects, 127.0.0.1 baseURL, dual-stack server, expect timeout, `UI_AUDIT_REUSE`
- `…\tests\e2e\materials.spec.ts`, `…\tests\e2e\materials-accessibility.spec.ts` — origin check accepts 127.0.0.1
- `…\next.config.ts` — `allowedDevOrigins: ['127.0.0.1']`
- `…\eslint.config.mjs` — jsx-a11y warn subset · `…\package.json` / `package-lock.json` — eslint-plugin-jsx-a11y devDep
- `…\app\providers.tsx` — MotionConfig reduced-motion · `…\app\globals.css` — Inter body font · `…\app\layout.tsx` — token bg
- `…\components\NotificationBell.tsx` — portal/fixed panel (UI-001)
- 32 files — `alert()` → sonner toast (UI-002): `app/(dashboard)/admin/{assignments/create,assignments/[id]/submissions,quizzes/create,quizzes/[id]/submissions,tests/create,tests/[id]/submissions,submissions,uploads}/page.tsx`, `…/admin/{settings/settings-client,lecture-slides/DeleteSlideButton,tutor-applications/_components/application-table}.tsx`, `…/student/{books/page,books/saved/page,settings/page}.tsx`, `components/{AnnouncementList,AssignmentSubmitButton,CourseList,CreateAnnouncementForm,CreateCourseForm,CreateLessonForm,CreateModuleForm,DeleteButton,HomePageClient,LectureSlideForm,MarkLessonCompleteButton,ModuleList,QuizSubmitButton,TestSubmitButton,VideoList}.tsx`, `components/books/SaveBookButton.tsx`, `components/admin/{OrgSyncButton,OrganizationsSyncButtons}.tsx`
- `…\app\blog\page.tsx` — nested-anchor fix + DB try/catch (UI-003/004) · `…\components\blog\blog-card.tsx` — contrast + dark (UI-005)
- `…\components\HomePageClient.tsx` — contrast, dark Latest-News, aria-label, touch targets (UI-005/009) · `…\app\pricing\components\PricingClient.tsx` — blue-600 CTAs
- `…\components\ui\confirm-modal.tsx`, `…\components\dashboard\DashboardModals.tsx`, `…\components\DashboardLayout.tsx`, `…\app\(dashboard)\admin\{assignments/[id]/submissions,quizzes/[id]/submissions,submissions}\page.tsx`, `…\admin\institutions\_components\institution-table.tsx` — solid scrims (no backdrop-blur)
- `…\components\auth\auth-glass-shell.tsx` — `min-h-dvh` + token bg · `…\app\universities\page.tsx` — token bg · `…\app\universities\_components\universities-directory.tsx` — `100dvh`
- `…\components\CookieConsentModal.tsx`, `…\components\DownloadBanner.tsx` — 44px targets · `…\components\ui\search-input.tsx` — `type=search` default
- `…\components\__tests__\mobile-part-c.test.tsx` — portal-aware notification assertion

(Paths above are relative to `C:\Users\Kafiswe Chimputu\WebstormProjects\AplusMentality\`.)
