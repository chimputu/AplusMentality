export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { Calendar, Clock, ExternalLink, MapPin, Video } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-shell';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function getStatusBadge(status: string) {
  switch (status) {
    case 'SCHEDULED':
      return 'bg-primary/10 text-primary';
    case 'COMPLETED':
      return 'bg-success-bg text-success';
    case 'CANCELLED':
      return 'bg-muted text-muted-foreground';
    case 'NO_SHOW':
      return 'bg-destructive/10 text-destructive';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export default async function StudentSessionsPage() {
  const { user } = await requireAuth(['STUDENT']);

  const sessions = await prisma.tutorSession.findMany({
    where: { studentId: user.id },
    include: {
      tutor: { select: { fullName: true } },
      course: { select: { code: true, title: true } },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  const upcoming = sessions.filter((s) => s.status === 'SCHEDULED');
  const past = sessions.filter((s) => s.status !== 'SCHEDULED');

  const renderCard = (session: (typeof sessions)[number]) => (
    <div key={session.id} className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-foreground">{session.title}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusBadge(session.status)}`}>
              {session.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Tutor: <span className="text-foreground font-medium">{session.tutor.fullName}</span>
            {session.course ? ` · ${session.course.code}` : ''}
          </p>
        </div>
        <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {session.mode}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 text-foreground">
          <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {session.scheduledAt.toLocaleString('en-ZM', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Africa/Lusaka',
          })}{' '}
          CAT
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {session.durationMinutes} min
        </span>
        {session.location && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {session.location}
          </span>
        )}
      </div>

      {session.notes && (
        <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-foreground">
          {session.notes}
        </p>
      )}

      {session.status === 'SCHEDULED' && session.meetingUrl && (
        <div className="pt-2 border-t border-border">
          <a
            href={session.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            Join Session
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-page mx-auto space-y-6">
      <PageHeader
        title={<>My Tutoring Sessions</>}
        description={<>View your scheduled lessons, meeting links, and tutor notes</>}
      />

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Upcoming</h2>
        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No upcoming tutoring sessions</p>
            <p className="text-xs text-muted-foreground mt-1">
              Request help from a verified tutor to schedule a session.
            </p>
            <Link
              href="/student/find-tutor"
              className="inline-flex items-center gap-1.5 mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
            >
              Find a Tutor
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">{upcoming.map(renderCard)}</div>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Past &amp; Cancelled</h2>
          <div className="grid grid-cols-1 gap-4">{past.map(renderCard)}</div>
        </section>
      )}
    </div>
  );
}
