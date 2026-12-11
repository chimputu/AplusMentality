'use client';

import { useMemo, useState } from 'react';
import { MATERIAL_TYPES, MATERIAL_VISIBILITIES } from '@/lib/materials/schemas';
import { UploadQueue, type UploadMetadata } from './UploadQueue';

interface CourseOption {
  id: string;
  code: string;
  title: string;
  programmeId: string | null;
}

interface ProgrammeOption {
  id: string;
  name: string;
}

interface UploadFormProps {
  role: string;
  courses: CourseOption[];
  programmes: ProgrammeOption[];
  maxFileBytes: number;
  maxDailyFiles: number;
  institutionAvailable: boolean;
  initialMaterial?: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    visibility: string;
    courseId: string | null;
    programmeId: string | null;
    year: number | null;
    week: number | null;
    tags: string[];
    selectedStudentIds: string[];
  } | null;
}

const TYPE_LABELS: Record<string, string> = {
  PAST_PAPER: 'Past paper',
  NOTES: 'Course notes',
  LECTURE_SLIDES: 'Lecture slides',
  VIDEO: 'Video file',
  AUDIO: 'Audio',
  IMAGE: 'Image',
  DOCUMENT: 'Document',
  OTHER: 'Other',
};

const VISIBILITY_LABELS: Record<string, string> = {
  PUBLIC: 'Public',
  INSTITUTION: 'My institution',
  COURSE: 'Course members',
  SELECTED_STUDENTS: 'Selected students',
  PRIVATE: 'Only me and authorized admins',
};

function csvValues(value: string): string[] {
  return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
}

export function UploadForm({ role, courses, programmes, maxFileBytes, maxDailyFiles, institutionAvailable, initialMaterial }: UploadFormProps) {
  const student = role === 'STUDENT';
  const globalAdmin = role === 'SUPER_ADMIN';
  const courseRequired = student || role === 'TUTOR' || role === 'LECTURER';
  const typeOptions = student ? ['PAST_PAPER', 'NOTES'] : MATERIAL_TYPES.filter((type) => type !== 'EXTERNAL_LINK');
  const visibilityOptions = globalAdmin
    ? ['PUBLIC']
    : MATERIAL_VISIBILITIES.filter((visibility) => visibility !== 'PUBLIC' && (role !== 'STUDENT' || visibility !== 'SELECTED_STUDENTS'));

  const [title, setTitle] = useState(initialMaterial?.title ?? '');
  const [description, setDescription] = useState(initialMaterial?.description ?? '');
  const [type, setType] = useState<string>(initialMaterial?.type ?? (student ? 'PAST_PAPER' : 'DOCUMENT'));
  const [visibility, setVisibility] = useState<string>(initialMaterial?.visibility ?? (globalAdmin ? 'PUBLIC' : courseRequired ? 'COURSE' : 'INSTITUTION'));
  const [courseId, setCourseId] = useState(initialMaterial?.courseId ?? '');
  const [programmeId, setProgrammeId] = useState(initialMaterial?.programmeId ?? '');
  const [year, setYear] = useState(initialMaterial?.year?.toString() ?? '');
  const [week, setWeek] = useState(initialMaterial?.week?.toString() ?? '');
  const [tagsText, setTagsText] = useState(initialMaterial?.tags.join(', ') ?? '');
  const [selectedIdsText, setSelectedIdsText] = useState(initialMaterial?.selectedStudentIds.join(', ') ?? '');
  const [rightsToShare, setRightsToShare] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedCourse = courses.find((course) => course.id === courseId);
  const selectedStudentIds = useMemo(() => csvValues(selectedIdsText), [selectedIdsText]);
  const metadata: UploadMetadata = {
    title: title.trim(),
    description: description.trim(),
    type,
    visibility,
    courseId,
    programmeId: selectedCourse?.programmeId ?? programmeId,
    replaceMaterialId: initialMaterial?.id ?? '',
    selectedStudentIds,
    year: year ? Number(year) : null,
    week: week ? Number(week) : null,
    tags: csvValues(tagsText),
    rightsToShare,
  };
  const metadataValid = title.trim().length >= 2
    && title.trim().length <= 160
    && csvValues(tagsText).length <= 10
    && csvValues(tagsText).every((tag) => tag.length <= 48)
    && (!year || (Number(year) >= 1900 && Number(year) <= 2100))
    && (!week || (Number(week) >= 1 && Number(week) <= 60))
    && (!courseRequired || Boolean(courseId))
    && (visibility !== 'COURSE' || Boolean(courseId))
    && (visibility !== 'SELECTED_STUDENTS' || (Boolean(courseId) && selectedStudentIds.length > 0))
    && (globalAdmin || institutionAvailable);

  function submitMetadata(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!metadataValid) {
      setFormError('Complete the required title, course, and institution fields before uploading.');
      return;
    }
    if (!rightsToShare) {
      setFormError('Confirm that you have the right to share this material.');
    }
  }

  return (
    <form onSubmit={submitMetadata} className="space-y-6" noValidate>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200 md:col-span-2">
          Title <span aria-hidden="true" className="text-rose-600">*</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200 md:col-span-2">
          Description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base sm:text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
          Material type
          <select value={type} onChange={(event) => setType(event.target.value)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
            {typeOptions.map((option) => <option key={option} value={option}>{TYPE_LABELS[option] ?? option}</option>)}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
          Who can access it?
          <select value={visibility} onChange={(event) => setVisibility(event.target.value)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
            {visibilityOptions.map((option) => <option key={option} value={option}>{VISIBILITY_LABELS[option]}</option>)}
          </select>
        </label>

        {!globalAdmin && courses.length > 0 && (
          <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
            Course {courseRequired && <span aria-hidden="true" className="text-rose-600">*</span>}
            <select value={courseId} onChange={(event) => setCourseId(event.target.value)} required={courseRequired} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
              <option value="">{courseRequired ? 'Choose a course' : 'No course'}</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.code} — {course.title}</option>)}
            </select>
          </label>
        )}

        {!globalAdmin && !courseId && !courseRequired && programmes.length > 0 && (
          <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
            Programme
            <select value={programmeId} onChange={(event) => setProgrammeId(event.target.value)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
              <option value="">All programmes</option>
              {programmes.map((programme) => <option key={programme.id} value={programme.id}>{programme.name}</option>)}
            </select>
          </label>
        )}

        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
          Academic year <span className="font-normal text-gray-500">(optional)</span>
          <input type="number" inputMode="numeric" min={1900} max={2100} value={year} onChange={(event) => setYear(event.target.value)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
          Week <span className="font-normal text-gray-500">(optional)</span>
          <input type="number" inputMode="numeric" min={1} max={60} value={week} onChange={(event) => setWeek(event.target.value)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200 md:col-span-2">
          Tags <span className="font-normal text-gray-500">(comma-separated, up to 10)</span>
          <input value={tagsText} onChange={(event) => setTagsText(event.target.value)} maxLength={500} placeholder="e.g. revision, calculus" className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
        </label>
        {visibility === 'SELECTED_STUDENTS' && (
          <label className="space-y-1.5 text-sm font-medium text-gray-800 dark:text-gray-200 md:col-span-2">
            Enrolled student IDs <span aria-hidden="true" className="text-rose-600">*</span>
            <textarea value={selectedIdsText} onChange={(event) => setSelectedIdsText(event.target.value)} placeholder="Paste Clerk user IDs separated by commas" rows={2} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100" />
            <span className="block text-xs font-normal text-gray-500">The server verifies every selected student is enrolled in this course.</span>
          </label>
        )}
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
        <p className="font-semibold">Copyright and takedown notice</p>
        <p className="mt-1">Only share material you created or have permission to share. Valid copyright takedown notices can be sent to <a className="underline underline-offset-2" href="mailto:legal@aplusmentality.com">legal@aplusmentality.com</a>.</p>
        <p className="mt-1">Uploads are private and quarantined; no file is available until scanning marks it clean.</p>
      </div>

      <label className="flex min-h-11 items-center gap-3 rounded-lg border border-gray-200 p-3 text-sm text-gray-800 dark:border-gray-700 dark:text-gray-200 cursor-pointer">
        <input type="checkbox" checked={rightsToShare} onChange={(event) => setRightsToShare(event.target.checked)} className="h-5 w-5 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
        <span>I have the right to share this material. <span aria-hidden="true" className="text-rose-600">*</span></span>
      </label>

      {formError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{formError}</p>}

      <UploadQueue metadata={metadata} maxFileBytes={maxFileBytes} maxFiles={maxDailyFiles} metadataValid={metadataValid} />
    </form>
  );
}