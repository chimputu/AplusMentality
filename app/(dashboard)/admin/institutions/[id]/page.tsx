export const dynamic = 'force-dynamic';

import { getInstitution } from '@/lib/actions/institution-crud';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Pencil, Building2, MapPin, Globe, Mail, Phone, GraduationCap, Users, BookOpen } from 'lucide-react';

const TYPE_EMOJI: Record<string, string> = {
  UNIVERSITY: '🎓',
  COLLEGE: '🏛️',
  POLYTECHNIC: '🔬',
  INSTITUTE: '🏫',
  MEDICAL_SCHOOL: '⚕️',
  BUSINESS_SCHOOL: '💼',
  TECHNICAL_COLLEGE: '🔧',
  VOCATIONAL_SCHOOL: '🛠️',
};

export default async function InstitutionViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const institution = await getInstitution(id);

  if (!institution) {
    notFound();
  }
  const inst = institution!;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/institutions"
          className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground transition text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Institutions
        </Link>
        <Link
          href={`/admin/institutions/${id}/edit`}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-hover transition"
        >
          <Pencil className="w-4 h-4" />
          Edit
        </Link>
      </div>

      {/* Institution Header */}
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-start gap-4">
          <span className="text-4xl">{TYPE_EMOJI[inst.type] || '🏫'}</span>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground">
              {inst.name}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-sm text-muted-foreground">
                {inst.shortName} · {inst.slug}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-info-bg text-primary dark:bg-info-bg dark:text-blue-300">
                {inst.type.replace(/_/g, ' ')}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  inst.isVerified
                    ? 'bg-success-bg text-success dark:bg-success-bg dark:text-green-300'
                    : 'bg-muted text-muted-foreground dark:bg-muted dark:text-muted-foreground'
                }`}
              >
                {inst.isVerified ? 'Verified' : 'Unverified'}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  inst.isActive
                    ? 'bg-success-bg text-success dark:bg-success-bg dark:text-green-300'
                    : 'bg-destructive/10 text-destructive dark:bg-destructive/10 dark:text-red-300'
                }`}
              >
                {inst.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>

        {inst.description && (
          <p className="mt-4 text-muted-foreground dark:text-muted-foreground">{inst.description}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground dark:text-muted-foreground">
          {inst.city && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4" />
              {inst.city}{inst.province && `, ${inst.province}`}
              {inst.country && `, ${inst.country}`}
            </span>
          )}
          {inst.website && (
            <a
              href={inst.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary dark:text-primary hover:underline"
            >
              <Globe className="w-4 h-4" />
              {inst.website}
            </a>
          )}
          {inst.email && (
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4" />
              {inst.email}
            </span>
          )}
          {inst.phone && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-4 h-4" />
              {inst.phone}
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <GraduationCap className="w-4 h-4" />
            <span className="text-sm">Levels</span>
          </div>
          <p className="text-2xl font-bold text-foreground">
            {inst.levels.length}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Building2 className="w-4 h-4" />
            <span className="text-sm">Faculties</span>
          </div>
          <p className="text-2xl font-bold text-foreground">
            {inst.faculties.length}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <BookOpen className="w-4 h-4" />
            <span className="text-sm">Programmes</span>
          </div>
          <p className="text-2xl font-bold text-foreground">
            {inst.programmes.length}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Users className="w-4 h-4" />
            <span className="text-sm">Users</span>
          </div>
          <p className="text-2xl font-bold text-foreground">
            {inst._count.users}
          </p>
        </div>
      </div>

      {/* Academic Structure */}
      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Academic Structure
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-2">
              Levels ({inst.levelType})
            </h3>
            <div className="space-y-1">
              {inst.levels.map((level) => (
                <div
                  key={level.id}
                  className="text-sm text-foreground py-1"
                >
                  {level.name}
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-2">
              Periods ({inst.periodType})
            </h3>
            <div className="space-y-1">
              {inst.periods.map((period) => (
                <div
                  key={period.id}
                  className="text-sm text-foreground py-1"
                >
                  {period.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Faculties */}
      {inst.faculties.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Faculties
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {inst.faculties.map((faculty) => (
              <div
                key={faculty.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted dark:bg-input/50"
              >
                <span className="font-mono text-xs font-medium text-primary dark:text-primary bg-info-bg dark:bg-info-bg px-2 py-1 rounded">
                  {faculty.code}
                </span>
                <span className="text-sm text-foreground">
                  {faculty.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Programmes */}
      {inst.programmes.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Programmes
          </h2>
          <div className="space-y-2">
            {inst.programmes.map((prog) => (
              <div
                key={prog.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted dark:bg-input/50"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-medium text-primary dark:text-primary bg-info-bg dark:bg-info-bg px-2 py-1 rounded">
                    {prog.code}
                  </span>
                  <span className="text-sm text-foreground">
                    {prog.name}
                  </span>
                  {prog.faculty && (
                    <span className="text-xs text-muted-foreground">
                      ({prog.faculty.name})
                    </span>
                  )}
                </div>
                {prog.branches.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {prog.branches.length} branch{prog.branches.length > 1 ? 'es' : ''}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
