# Plan: Enable CourseSelect in the Admin Videos upload form

- **Status:** Implemented and verified (regression test + signed-in browser check on a production build). The identical defect was also found and fixed in `app/(dashboard)/admin/past-papers/create/page.tsx` during the post-implementation sweep of all `CourseSelect`/`BranchSelect`/`ProgrammeSelect` consumers; all other consumers already passed their prerequisite props.
- **Audited at commit:** `31c99b9` (main, clean tree apart from this file)
- **Surface:** `/admin/videos` upload form — Academic Details + Course sections
- **Finding:** Improve UI audit Finding #1 (Course prerequisite contradiction, Medium confidence)
- **Change type:** One-line prop wiring correction in one consumer. No new components, tokens, or APIs.

## Problem

In the Admin Videos upload form, after selecting a University and a Programme,
the Course dropdown stays permanently disabled showing "Select programme first"
(with a warning icon), even though the adjacent helper text reads "Showing
programmes for {University}" and a programme is selected. With "Attach to
existing" mode selected, a course can never be chosen, so the form's primary
task cannot be completed in that mode.

## Evidence (verified in source at the audited commit)

- `components/VideoUploadForm.tsx:36-39` — the form already holds the needed
  state: `universityId`, `programmeId`, `year`, `period`.
- `components/VideoUploadForm.tsx:529-544` — the existing-mode branch renders
  `CourseSelect` with only `value` and `onChange`; none of that state is passed.
- `components/ui/selects/course-select.tsx:29` —
  `const prerequisiteMet = !!programmeId || !!universityId;` — with both props
  unset this is always `false`.
- `components/ui/data-select.tsx:126-147` — when `prerequisiteMet === false`,
  `DataSelect` renders the permanently disabled select with
  `prerequisiteMessage` ("Select programme first", `course-select.tsx:39`).

## Exemplar (existing owner pattern to copy exactly)

`components/LectureSlideForm.tsx:318-325` — the sibling upload form passes all
four scope props to the same `CourseSelect` owner:

```tsx
<CourseSelect
  programmeId={programmeId || undefined}
  universityId={institutionId || undefined}
  year={year}
  period={period || undefined}
  value={courseId}
  onChange={setCourseId}
/>
```

(`components/admin/university-programme-select.tsx:120-127` likewise passes
`programmeId`.) `CourseSelect` also forwards `programmeId`, `universityId`,
`year`, and `period` as `/api/courses` query params
(`course-select.tsx:42-47`), so all four props belong in the fix.

## Exact change

File: `components/VideoUploadForm.tsx`, existing-mode branch only
(currently lines 528-544). Add the four props; leave `value` and the existing
`onChange` handler (including its auto-infer fetch) unchanged:

```diff
         {courseMode === 'existing' ? (
           <CourseSelect
+            programmeId={programmeId || undefined}
+            universityId={universityId || undefined}
+            year={year}
+            period={period || undefined}
             value={courseId}
             onChange={(v) => {
               setCourseId(v);
               // Auto-infer academic scope from selected course
```

Note: `VideoUploadForm` names the state `universityId` (not `institutionId`
as in `LectureSlideForm`); keep the local names as-is.

## Verification

1. `npx tsc --noEmit` — clean.
2. `npx eslint components/VideoUploadForm.tsx` — no new errors.
3. Run the existing test suites that touch selects/forms:
   `npx vitest run components/ui/__tests__/search-input.test.tsx components/__tests__/DashboardLayout.test.tsx`
   (plus any VideoUploadForm-specific tests if present).
4. Manual browser check (production build or dev server, signed in as
   SUPER_ADMIN): open `/admin/videos` → Academic Details: select a University →
   select a Programme → confirm the Course dropdown becomes enabled and lists
   that programme's courses (or shows `DataSelect`'s empty state with the
   "Create course" action if none exist) → select a course and confirm the
   existing auto-infer behavior still updates University/Programme/Year/Period.

## Out of scope

- University label format (`{name} ({code})` slug vs `InstitutionSelect`'s
  short-name format) — separate owner families, no deterministic correction
  established in the audit.
- Radio label wrapping in the Course mode selector.
- Replacing hand-rolled selects in `VideoUploadForm` with the
  `components/ui/selects/*` family.
- Any change to `CourseSelect` or `DataSelect` themselves.

## Acceptance criteria

- [x] With no university/programme chosen, Course still shows the prerequisite
      disabled state (unchanged `DataSelect` behavior). Verified in browser.
- [x] After selecting a university (and programme), Course becomes enabled and
      loads courses filtered by the selected scope. Verified in browser
      (enabled with "Select course"; the dev DB has no courses for that
      programme/year combination, so the correct empty state renders).
- [x] "Create new" course mode is unaffected.
- [x] Regression test: `components/__tests__/video-upload-form.test.tsx`
      reproduces the screenshot flow and fails without the prop wiring.
