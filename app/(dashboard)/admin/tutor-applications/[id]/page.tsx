export const dynamic = 'force-dynamic';

import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getTutorApplication } from '@/lib/actions/tutor-application';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  GraduationCap,
  Briefcase,
  FileText,
  MessageSquare,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Shield,
  Users,
  BookOpen,
  CreditCard,
  MapPin,
} from 'lucide-react';
import { formatDateTime } from '@/lib/date-format';

const statusBadge = (status: string) => {
  const config: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; label: string }> = {
    PENDING: { icon: Clock, color: 'text-yellow-500', label: 'Pending' },
    UNDER_REVIEW: { icon: AlertCircle, color: 'text-primary', label: 'Under Review' },
    APPROVED: { icon: CheckCircle, color: 'text-green-500', label: 'Approved' },
    REJECTED: { icon: XCircle, color: 'text-destructive', label: 'Rejected' },
    WITHDRAWN: { icon: XCircle, color: 'text-muted-foreground', label: 'Withdrawn' },
  };
  const c = config[status] || config.PENDING;
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${c.color}`}>
      <Icon className="w-4 h-4" />
      {c.label}
    </span>
  );
};

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let application: Awaited<ReturnType<typeof getTutorApplication>>;
  try {
    application = await getTutorApplication(id);
  } catch {
    redirect('/unauthorized');
  }

  if (!application) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-xl font-bold text-foreground">
          Application not found
        </h1>
        <Link href="/admin/tutor-applications" className="text-primary hover:underline mt-4 inline-block">
          Back to list
        </Link>
      </div>
    );
  }

  const qualifications = application.qualifications as
    | Array<{ degree: string; institution: string; year: number }>
    | null
    | undefined;

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      <Link
        href="/admin/tutor-applications"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to applications
      </Link>

      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {application.fullName}
          </h1>
          <p className="text-muted-foreground dark:text-muted-foreground mt-1">
            Tutor Application
          </p>
        </div>
        {statusBadge(application.status)}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Info */}
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-muted-foreground" />
            Personal Information
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Full Name</dt>
              <dd className="text-foreground font-medium">
                {application.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground flex items-center gap-1">
                <Mail className="w-3 h-3" /> Email
              </dt>
              <dd className="text-foreground font-medium">
                {application.email}
              </dd>
            </div>
            {application.phone && (
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Phone
                </dt>
                <dd className="text-foreground font-medium">
                  {application.phone}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Identity Verification */}
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-muted-foreground" />
            Identity Verification
          </h2>
          <dl className="space-y-4 text-sm">
            {/* Profile Photo */}
            {application.profilePhotoUrl && (
              <div>
                <dt className="text-muted-foreground mb-2">Profile Photo</dt>
                <dd>
                  <div className="flex items-center gap-4">
                    <Image
                      src={application.profilePhotoUrl}
                      alt="Profile"
                      width={64}
                      height={64}
                      unoptimized
                      className="w-16 h-16 rounded-full object-cover border-2 border-border"
                    />
                    <div className="space-x-2">
                      <a
                        href={application.profilePhotoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary dark:text-primary hover:underline"
                      >
                        View Full Size
                      </a>
                      <a
                        href={application.profilePhotoUrl}
                        download
                        className="text-xs text-primary dark:text-primary hover:underline"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                </dd>
              </div>
            )}

            {/* NRC */}
            {(application.nrcFrontUrl || application.nrcBackUrl) && (
              <div>
                <dt className="text-muted-foreground mb-2">
                  <span className="flex items-center gap-1">
                    <CreditCard className="w-3 h-3" /> NRC Card
                  </span>
                </dt>
                <dd className="space-y-2">
                  {application.nrcNumber && (
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                      NRC Number: <span className="font-medium text-foreground">{application.nrcNumber}</span>
                    </p>
                  )}
                  <div className="flex gap-4">
                    {application.nrcFrontUrl && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Front</p>
                        <a
                          href={application.nrcFrontUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block w-32 rounded overflow-hidden border border-border"
                        >
                          <Image
                            src={application.nrcFrontUrl}
                            alt="NRC Front"
                            width={128}
                            height={80}
                            unoptimized
                            className="w-full object-cover"
                          />
                        </a>
                        <div className="mt-1 space-x-2">
                          <a
                            href={application.nrcFrontUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary dark:text-primary hover:underline"
                          >
                            View
                          </a>
                          <a
                            href={application.nrcFrontUrl}
                            download
                            className="text-xs text-primary dark:text-primary hover:underline"
                          >
                            Download
                          </a>
                        </div>
                      </div>
                    )}
                    {application.nrcBackUrl && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Back</p>
                        <a
                          href={application.nrcBackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block w-32 rounded overflow-hidden border border-border"
                        >
                          <Image
                            src={application.nrcBackUrl}
                            alt="NRC Back"
                            width={128}
                            height={80}
                            unoptimized
                            className="w-full object-cover"
                          />
                        </a>
                        <div className="mt-1 space-x-2">
                          <a
                            href={application.nrcBackUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary dark:text-primary hover:underline"
                          >
                            View
                          </a>
                          <a
                            href={application.nrcBackUrl}
                            download
                            className="text-xs text-primary dark:text-primary hover:underline"
                          >
                            Download
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Professional Info */}
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-muted-foreground" />
            Professional Information
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Experience</dt>
              <dd className="text-foreground font-medium">
                {application.experienceYears} years
              </dd>
            </div>
            {application.institution && (
              <div>
                <dt className="text-muted-foreground">Institution</dt>
                <dd className="text-foreground font-medium">
                  {application.institution.shortName || application.institution.name}
                </dd>
              </div>
            )}
            {application.teachingModes && application.teachingModes.length > 0 && (
              <div>
                <dt className="text-muted-foreground">Teaching Modes</dt>
                <dd className="flex flex-wrap gap-1 mt-1">
                  {application.teachingModes.map((mode: string) => (
                    <span key={mode} className="px-2 py-0.5 bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300 text-xs rounded-full">
                      {mode}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {application.physicalLocation && (
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Location
                </dt>
                <dd className="text-foreground font-medium">
                  {application.physicalLocation}
                </dd>
              </div>
            )}
            {application.hourlyRateZMW !== null && application.hourlyRateZMW !== undefined && (
              <div>
                <dt className="text-muted-foreground">Hourly Rate</dt>
                <dd className="text-foreground font-medium">
                  K{application.hourlyRateZMW.toLocaleString()} ZMW
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Qualifications */}
        {qualifications && qualifications.length > 0 && (
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-muted-foreground" />
              Qualifications
            </h2>
            <div className="space-y-3">
              {qualifications.map((q, i) => (
                <div key={i} className="border-l-2 border-primary pl-3">
                  <p className="text-sm font-medium text-foreground">
                    {q.degree}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {q.institution} • {q.year}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Grade 12 Results */}
        {application.grade12School && (
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-muted-foreground" />
              Grade 12 Results
            </h2>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">School</dt>
                <dd className="text-foreground font-medium">{application.grade12School}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Year</dt>
                <dd className="text-foreground font-medium">{application.grade12Year}</dd>
              </div>
              {application.grade12Summary && (
                <div>
                  <dt className="text-muted-foreground">Summary</dt>
                  <dd className="text-foreground">{application.grade12Summary}</dd>
                </div>
              )}
              {application.grade12ResultsUrl && (
                <div className="pt-2">
                  <a
                    href={application.grade12ResultsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary dark:text-primary hover:underline"
                  >
                    View Results Document →
                  </a>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Current Academic Records */}
        {application.currentInstitution && (
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-muted-foreground" />
              Current Academic Records
            </h2>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Institution</dt>
                <dd className="text-foreground font-medium">{application.currentInstitution}</dd>
              </div>
              {application.currentProgramme && (
                <div>
                  <dt className="text-muted-foreground">Programme</dt>
                  <dd className="text-foreground font-medium">{application.currentProgramme}</dd>
                </div>
              )}
              {application.currentYear && (
                <div>
                  <dt className="text-muted-foreground">Year</dt>
                  <dd className="text-foreground font-medium">Year {application.currentYear}</dd>
                </div>
              )}
              {application.academicSummary && (
                <div>
                  <dt className="text-muted-foreground">Summary</dt>
                  <dd className="text-foreground">{application.academicSummary}</dd>
                </div>
              )}
              {application.academicRecordsUrl && (
                <div className="pt-2">
                  <a
                    href={application.academicRecordsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary dark:text-primary hover:underline"
                  >
                    View Academic Records →
                  </a>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* CV */}
        {application.cvUrl && (
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted-foreground" />
              CV / Resume
            </h2>
            <a
              href={application.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary dark:text-primary hover:underline"
            >
              View CV →
            </a>
          </div>
        )}

        {/* References */}
        {application.references.length > 0 && (
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-muted-foreground" />
              References ({application.references.length})
            </h2>
            <div className="space-y-4">
              {application.references.map((ref) => (
                <div key={ref.id} className="border-l-2 border-green-500 pl-3">
                  <p className="text-sm font-medium text-foreground">
                    {ref.fullName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ref.relationship}
                    {ref.institution && ` • ${ref.institution}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ref.email}
                    {ref.phone && ` • ${ref.phone}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Course Offerings */}
        <div className="md:col-span-2 bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-muted-foreground" />
            Courses They Want to Teach ({application.offerings.length})
          </h2>
          {application.offerings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No courses selected yet. Once approved, this tutor can apply for courses as they become available.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {application.offerings.map((off) => (
                <div key={off.id} className="p-4 rounded-control border border-control-border">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground">
                        {off.title}
                      </h3>
                      {off.course ? (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Catalog course: <span className="font-medium text-foreground">{off.course.code}</span>
                          {off.course.tutorId ? (
                            <span className="ml-1.5 text-amber-700 dark:text-amber-400">· Already has a tutor</span>
                          ) : (
                            <span className="ml-1.5 text-success">· Available (will be assigned on approval)</span>
                          )}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Not linked to a catalog course yet
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-medium text-success bg-success-bg dark:bg-success-bg px-2 py-0.5 rounded-full">
                      K{off.priceZMW}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {off.level} • {off.durationMinutes}min
                  </p>
                  {off.description && (
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground line-clamp-2">
                      {off.description}
                    </p>
                  )}
                  {off.modes && off.modes.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {off.modes.map((mode: string) => (
                        <span key={mode} className="px-2 py-0.5 bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300 text-xs rounded-full">
                          {mode}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Teaching Philosophy */}
        {application.teachingPhilosophy && (
          <div className="md:col-span-2 bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-muted-foreground" />
              Teaching Philosophy
            </h2>
            <p className="text-sm text-foreground whitespace-pre-wrap">
              {application.teachingPhilosophy}
            </p>
          </div>
        )}

        {/* Timeline */}
        <div className="md:col-span-2 bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-muted-foreground" />
            Timeline
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="text-foreground font-medium">
                {formatDateTime(application.submittedAt)}
              </dd>
            </div>
            {application.reviewedAt && (
              <div>
                <dt className="text-muted-foreground">Reviewed</dt>
                <dd className="text-foreground font-medium">
                  {formatDateTime(application.reviewedAt)}
                </dd>
              </div>
            )}
            {application.decidedAt && (
              <div>
                <dt className="text-muted-foreground">Decision Made</dt>
                <dd className="text-foreground font-medium">
                  {formatDateTime(application.decidedAt)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Admin Notes */}
        {application.adminNotes && (
          <div className="md:col-span-2 bg-primary-light dark:bg-info-bg border border-primary/30 dark:border-primary/30 rounded-2xl p-6">
            <h3 className="font-semibold text-primary dark:text-blue-200 mb-2">
              Admin Notes
            </h3>
            <p className="text-sm text-primary dark:text-blue-300 whitespace-pre-wrap">
              {application.adminNotes}
            </p>
          </div>
        )}

        {/* Rejection Reason */}
        {application.rejectionReason && (
          <div className="md:col-span-2 bg-red-50 dark:bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-2xl p-6">
            <h3 className="font-semibold text-destructive dark:text-red-200 mb-2">
              Rejection Reason
            </h3>
            <p className="text-sm text-red-700 dark:text-red-300 whitespace-pre-wrap">
              {application.rejectionReason}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
