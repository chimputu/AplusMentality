'use client';
import { Input } from '@/components/ui/input';

import { useState, useTransition, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react';
import { createTutor } from '@/lib/actions/tutor-crud';
import { toast } from 'sonner';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { BranchSelect } from '@/components/ui/selects/branch-select';
import { Textarea } from '@/components/ui/textarea';

const TUTOR_MODES = [
  { value: 'online', label: 'Online' },
  { value: 'in-person', label: 'In Person' },
  { value: 'hybrid', label: 'Hybrid' },
];

const CONTACT_VIA = [
  { value: 'form', label: 'Contact Form' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'whatsapp', label: 'WhatsApp' },
];

export default function NewTutorForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Personal info
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  // Academic affiliation
  const [universityId, setUniversityId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [yearsExperience, setYearsExperience] = useState(0);

  // Availability & mode
  const [availability, setAvailability] = useState('');
  const [mode, setMode] = useState('online');
  const [contactVia, setContactVia] = useState('form');

  // Status
  const [isVerified, setIsVerified] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // Specialties
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; code: string; title: string; year?: number | null }>>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);

  // Fetch courses for the selected university
  useEffect(() => {
    if (!universityId) {
      queueMicrotask(() => { void setCourses([]); });
      return;
    }
    queueMicrotask(() => setCoursesLoading(true));
    fetch(`/api/courses?universityId=${universityId}&all=true`)
      .then((res) => res.json())
      .then((json) => {
        setCourses(json.data || []);
      })
      .catch(() => setCourses([]))
      .finally(() => setCoursesLoading(false));
  }, [universityId]);

  const toggleCourse = (courseId: string) => {
    setSelectedCourses((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        await createTutor({
          fullName,
          email,
          phone: phone || undefined,
          bio: bio || undefined,
          universityId: universityId || undefined,
          programmeId: programmeId || undefined,
          branchId: branchId || undefined,
          yearsExperience,
          availability: availability || undefined,
          mode,
          contactVia,
          isVerified,
          isActive,
          specialtyCourseIds: selectedCourses.length > 0 ? selectedCourses : undefined,
        });

        toast.success('Tutor created successfully');
        router.push('/admin/tutors');
      } catch (err: unknown) {
        toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to create tutor');
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/tutors"
          className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground transition text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tutors
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-foreground">Add New Tutor</h1>
        <p className="text-muted-foreground dark:text-muted-foreground text-sm mt-0.5">
          Create a new tutor profile with academic affiliation and course specialties.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Personal Information */}
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Personal Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Dr. John Banda" />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Email <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="john.banda@unza.zm" />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Phone
              </label>
              <Input className="w-full" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+260 97 0000000" />
            </div>

            <div>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                Profile photos can be uploaded after creating the tutor.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Bio
            </label>
            <Textarea className="w-full" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="Brief biography, qualifications, and teaching experience..." />
          </div>
        </div>

        {/* Academic Affiliation */}
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Academic Affiliation
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InstitutionSelect
              value={universityId}
              onChange={(v) => {
                setUniversityId(v);
                setProgrammeId('');
                setBranchId('');
              }}
            />

            <ProgrammeSelect
              institutionId={universityId || undefined}
              value={programmeId}
              onChange={(v) => {
                setProgrammeId(v);
                setBranchId('');
              }}
            />

            <BranchSelect
              programmeId={programmeId || undefined}
              value={branchId}
              onChange={setBranchId}
            />

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Years of Experience
              </label>
              <Input className="w-full" type="number" min={0} max={60} value={yearsExperience} onChange={(e) => setYearsExperience(parseInt(e.target.value) || 0)} />
            </div>
          </div>
        </div>

        {/* Availability & Mode */}
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Availability & Mode
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Tutoring Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full border border-control-border dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {TUTOR_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Contact Via
              </label>
              <select
                value={contactVia}
                onChange={(e) => setContactVia(e.target.value)}
                className="w-full border border-control-border dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {CONTACT_VIA.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Availability
              </label>
              <Input className="w-full" type="text" value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="Mon-Fri, 9AM-5PM" />
            </div>
          </div>
        </div>

        {/* Course Specialties */}
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Course Specialties
          </h2>
          <p className="text-sm text-muted-foreground">
            Select the courses this tutor can teach. These will appear as their specialties.
          </p>

          {selectedCourses.length > 0 && (
            <div className="flex flex-wrap gap-2 p-3 bg-primary-light rounded-lg">
              {selectedCourses.map((courseId) => {
                const course = courses.find((c) => c.id === courseId);
                return course ? (
                  <span
                    key={courseId}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-info-bg dark:bg-blue-900/40 text-primary dark:text-blue-300 rounded"
                  >
                    {course.code} - {course.title}
                    <button
                      type="button"
                      onClick={() => toggleCourse(courseId)}
                      className="ml-1 hover:text-blue-900 dark:hover:text-blue-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ) : null;
              })}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto space-y-2 rounded-control border border-control-border p-3">
            {coursesLoading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Loading courses...</p>
            ) : courses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No courses available</p>
            ) : (
              courses.map((course) => (
                <label
                  key={course.id}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedCourses.includes(course.id)}
                    onChange={() => toggleCourse(course.id)}
                    className="w-4 h-4 rounded border-control-border text-primary focus:ring-ring"
                  />
                  <span className="text-sm font-mono text-muted-foreground shrink-0">
                    {course.code}
                  </span>
                  <span className="text-sm text-foreground">{course.title}</span>
                </label>
              ))
            )}
          </div>
        </div>

        {/* Status */}
        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Status</h2>

          <div className="flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-control-border text-primary focus:ring-ring"
              />
              <span className="text-sm text-foreground">Active</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                className="w-4 h-4 rounded border-control-border text-primary focus:ring-ring"
              />
              <span className="text-sm text-foreground">Verified</span>
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/tutors"
            className="px-4 py-2.5 text-sm font-medium text-foreground bg-white dark:bg-muted border border-control-border dark:border-border rounded-lg hover:bg-muted dark:hover:bg-muted transition"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="px-6 py-2.5 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-hover transition disabled:opacity-50 inline-flex items-center gap-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Create Tutor
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
