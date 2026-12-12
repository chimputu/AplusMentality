export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, XCircle, MessageSquare } from 'lucide-react';
import TutorImageUploader from '@/components/tutor-image-uploader';
import { updateTutor } from '@/lib/actions/tutor-crud';
import { revalidatePath } from 'next/cache';

// TEMPORARY DIAGNOSTIC WRAPPER (remove once prod #441 cause is identified):
// catches server-render errors and displays name/message/stack on the page
// itself so the exact production error is visible without server-log access.
export default async function AdminTutorDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  try {
    return await TutorDetailContent(props);
  } catch (err) {
    const e = err as Error & { digest?: string };
    const digest = e?.digest ?? '';
    if (
      digest.startsWith('NEXT_NOT_FOUND') ||
      digest.startsWith('NEXT_REDIRECT') ||
      e?.name === 'NEXT_NOT_FOUND' ||
      e?.name === 'NEXT_REDIRECT_ERROR'
    ) {
      throw err;
    }
    console.error('[TutorDetailDiagnostic] server render failed:', err);
    return (
      <div className="space-y-4 rounded-xl border border-red-300 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/40">
        <h1 className="text-lg font-bold text-red-800 dark:text-red-300">
          Diagnostic: tutor page render error captured
        </h1>
        <pre className="whitespace-pre-wrap break-words text-xs text-red-700 dark:text-red-300">
          {`${e?.name ?? 'Error'}: ${e?.message ?? String(err)}${e?.digest ? `\ndigest: ${e.digest}` : ''}\n\n${e?.stack ?? ''}`}
        </pre>
        <p className="text-xs text-red-600 dark:text-red-400">
          TEMPORARY diagnostic output — screenshot this and report it. It will be removed after the fix.
        </p>
      </div>
    );
  }
}

async function TutorDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Explicit auth + tenant scope (defense in depth beyond the admin layout):
  // SUPER_ADMIN may view any tutor; ADMIN only tutors in their own
  // institution (fail closed when the ADMIN has no institution).
  const { role: userRole, user: adminUser } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  let tutor: any = null;
  try {
    tutor = await prisma.tutor.findUnique({
      where: { id },
      include: {
        institution: true,
        programme: true,
        branch: true,
        specialties: { include: { course: true } },
        _count: { select: { requests: true } },
      },
    });
  } catch (err) {
    console.error('[AdminTutorDetail] Failed to fetch tutor:', err);
  }

  if (!tutor) {
    notFound();
  }

  if (userRole === 'ADMIN') {
    if (!adminUser.institutionId || tutor.institutionId !== adminUser.institutionId) {
      notFound();
    }
  }

  const handleUpdate = async (formData: FormData) => {
    // FormData.get() returns null for missing fields; the zod schema rejects
    // null for optional string fields, so normalize missing/empty to undefined.
    const optionalString = (key: string) => {
      const value = formData.get(key);
      return typeof value === 'string' && value !== '' ? value : undefined;
    };
    await updateTutor(id, {
      fullName: formData.get('fullName') as string,
      email: formData.get('email') as string,
      phone: optionalString('phone'),
      bio: optionalString('bio'),
      institutionId: (formData.get('institutionId') as string) || (formData.get('universityId') as string) || null,
      programmeId: (formData.get('programmeId') as string) || null,
      branchId: (formData.get('branchId') as string) || null,
      yearsExperience: Number(formData.get('yearsExperience')),
      availability: optionalString('availability'),
      mode: optionalString('mode'),
      contactVia: optionalString('contactVia'),
      isVerified: formData.get('isVerified') === 'on',
      isActive: formData.get('isActive') === 'on',
    });
    revalidatePath(`/admin/tutors/${id}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/tutors"
          className="inline-flex items-center gap-2 text-gray-600 dark:text-muted-foreground hover:text-gray-900 dark:hover:text-gray-100 transition text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tutors
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {tutor.fullName}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {tutor.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tutor.isVerified && (
            <span className="inline-flex items-center gap-1 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-1 rounded">
              <CheckCircle className="w-3 h-3" />
              Verified
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded ${
              tutor.isActive
                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
            }`}
          >
            {tutor.isActive ? (
              <CheckCircle className="w-3 h-3" />
            ) : (
              <XCircle className="w-3 h-3" />
            )}
            {tutor.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Photo upload */}
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Profile Photo
          </h2>
          <TutorImageUploader tutorId={tutor.id} currentUrl={tutor.avatarUrl} />
        </div>

        {/* Right column - Editable form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Info */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Personal Information
            </h2>
            <form action={handleUpdate} className="space-y-4">
              {/* Preserve fields managed outside this form (displayed read-only below) */}
              <input type="hidden" name="mode" value={tutor.mode ?? ''} />
              <input type="hidden" name="contactVia" value={tutor.contactVia ?? ''} />
              <input type="hidden" name="availability" value={tutor.availability ?? ''} />
              <input type="hidden" name="institutionId" value={tutor.institutionId ?? ''} />
              <input type="hidden" name="programmeId" value={tutor.programmeId ?? ''} />
              <input type="hidden" name="branchId" value={tutor.branchId ?? ''} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1.5">
                    Full Name
                  </label>
                  <input
                    name="fullName"
                    type="text"
                    defaultValue={tutor.fullName}
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1.5">
                    Email
                  </label>
                  <input
                    name="email"
                    type="email"
                    defaultValue={tutor.email}
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1.5">
                    Phone
                  </label>
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={tutor.phone || ''}
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1.5">
                    Years of Experience
                  </label>
                  <input
                    name="yearsExperience"
                    type="number"
                    min={0}
                    max={60}
                    defaultValue={tutor.yearsExperience}
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1.5">
                  Bio
                </label>
                <textarea
                  name="bio"
                  rows={3}
                  defaultValue={tutor.bio || ''}
                  className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2">
                  <input
                    name="isVerified"
                    type="checkbox"
                    defaultChecked={tutor.isVerified}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700 dark:text-foreground">Verified</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    name="isActive"
                    type="checkbox"
                    defaultChecked={tutor.isActive}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700 dark:text-foreground">Active</span>
                </label>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
              >
                Save Changes
              </button>
            </form>
          </div>

          {/* Availability & Mode */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Availability & Mode
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Mode
                </label>
                <p className="text-sm text-foreground capitalize">
                  {tutor.mode}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Contact Via
                </label>
                <p className="text-sm text-foreground capitalize">
                  {tutor.contactVia}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Availability
                </label>
                <p className="text-sm text-foreground">
                  {tutor.availability || 'Not set'}
                </p>
              </div>
            </div>
          </div>

          {/* Academic Affiliation */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Academic Affiliation
            </h2>
            <div className="space-y-2">
              {tutor.institution && (
                <p className="text-sm text-gray-600 dark:text-muted-foreground">
                  <span className="font-medium">University:</span>{' '}
                  {tutor.institution.name}
                  {(tutor.institution.shortName || tutor.institution.slug) && (
                    <> ({tutor.institution.shortName || tutor.institution.slug})</>
                  )}
                </p>
              )}
              {!tutor.institution && (
                <p className="text-sm text-gray-600 dark:text-muted-foreground">
                  <span className="font-medium">University:</span> Not assigned
                </p>
              )}
              {tutor.programme && (
                <p className="text-sm text-gray-600 dark:text-muted-foreground">
                  <span className="font-medium">Programme:</span> {tutor.programme.name}
                </p>
              )}
              {tutor.branch && (
                <p className="text-sm text-gray-600 dark:text-muted-foreground">
                  <span className="font-medium">Branch:</span> {tutor.branch.name}
                </p>
              )}
            </div>
          </div>

          {/* Specialties */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Course Specialties
            </h2>
            {(tutor.specialties ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No specialties assigned yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(tutor.specialties ?? []).map((s: any) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded"
                  >
                    {s.course?.code ?? 'Unknown course'}
                    {s.course?.title ? ` - ${s.course.title}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Activity
            </h2>
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-muted-foreground">
              <MessageSquare className="w-4 h-4" />
              {tutor._count?.requests ?? 0} requests received
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
