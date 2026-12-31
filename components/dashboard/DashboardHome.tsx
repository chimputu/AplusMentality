'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Users,
  Library,
  ClipboardList,
  Search,
  Plus,
  Video,
  Presentation,
  HelpCircle,
  Megaphone,
  MessageSquare,
  FileText,
  ShieldCheck,
  Building2,
  Globe2,
  CheckCircle2,
  Circle,
  ArrowRight,
  Clock,
  Upload,
  FileQuestion,
  BellRing,
  Layers,
} from 'lucide-react';
import type { DashboardData, DashboardCourse } from '@/lib/dashboard/get-dashboard-data';
import { CourseCard } from '@/components/course-card';
import { CreateCourseModal, AddVideoModal, CreateAnnouncementModal } from './DashboardModals';
import { UpdateRealNameModal } from './UpdateRealNameModal';
import { GreetingHeroBanner } from './GreetingHeroBanner';

const cardCls = 'rounded-2xl border border-border bg-card shadow-xs';
const primaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const outlineBtn =
  'inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition hover:border-control-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const heroPrimaryBtn =
  'inline-flex min-h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-primary px-2 py-1.5 text-[10.5px] font-semibold tracking-tight text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-10 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm sm:tracking-normal';
const heroOutlineBtn =
  'inline-flex min-h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-border bg-card px-2 py-1.5 text-[10.5px] font-semibold tracking-tight text-foreground transition hover:border-control-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-10 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm sm:tracking-normal';

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

const KPI_ICONS = {
  courses: { Icon: BookOpen, tint: 'bg-muted text-muted-foreground' },
  students: { Icon: Users, tint: 'bg-muted text-muted-foreground' },
  materials: { Icon: Library, tint: 'bg-muted text-muted-foreground' },
  assessments: { Icon: ClipboardList, tint: 'bg-muted text-muted-foreground' },
} as const;

function DashboardCourseCard({ course }: { course: DashboardCourse }) {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const { percentage, completedItems, totalItems, label: progressLabel } = course.progress;
  const stats = [
    {
      Icon: Video,
      count: course.counts.videos,
      label: 'Videos',
      href: `${course.manageHref}?tab=materials#course-videos`,
    },
    {
      Icon: Presentation,
      count: course.counts.slides,
      label: 'Slides',
      href: `${course.manageHref}?tab=materials`,
    },
    {
      Icon: HelpCircle,
      count: course.counts.quizzes + course.counts.tests + course.counts.assessments,
      label: 'Quizzes',
      href: `${course.manageHref}?tab=assessments`,
    },
    {
      Icon: FileText,
      count: course.counts.assignments + course.counts.pastPapers,
      label: 'Documents',
      href: `${course.manageHref}?tab=materials`,
    },
  ];

  return (
    <CourseCard
      compact
      code={course.code}
      category={course.category || course.departmentLabel}
      title={course.title}
      description={course.description}
      image={course.thumbnail}
      imageAlt={course.title}
      priceLabel="Free"
      href={course.manageHref}
      statusBadge={
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
            course.isPublished
              ? 'bg-success-bg text-emerald-800 dark:text-success'
              : 'bg-warning-bg text-amber-800 dark:text-warning'
          }`}
        >
          {course.isPublished ? (
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
          ) : null}
          {course.isPublished ? 'Published' : 'Draft'}
        </span>
      }
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          {course.instructorName ? (
            <div className="flex min-w-0 items-center gap-2">
              {course.instructorImage && !avatarBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={course.instructorImage}
                  alt=""
                  onError={() => setAvatarBroken(true)}
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                  {initials(course.instructorName)}
                </span>
              )}
              <span className="truncate text-xs font-medium text-muted-foreground">
                {course.instructorName}
              </span>
            </div>
          ) : (
            <span className="truncate text-xs text-muted-foreground">Unassigned</span>
          )}
          <span className="flex shrink-0 items-center gap-1 font-medium whitespace-nowrap text-muted-foreground">
            <Users className="h-3.5 w-3.5" aria-hidden="true" /> {course.enrolledCount} Enrolled
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-muted/60 p-1">
          {stats.map(({ Icon, count, label, href }) => (
            <Link
              key={label}
              href={href}
              onClick={(e) => e.stopPropagation()}
              title={`View ${label} (${count})`}
              aria-label={`View ${label} (${count})`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-info-bg hover:text-primary cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {count}
            </Link>
          ))}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">{progressLabel}</span>
            <span className="font-semibold text-foreground tabular-nums">
              {completedItems !== null && totalItems !== null
                ? `${percentage}% · ${completedItems}/${totalItems}`
                : `${percentage}%`}
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${progressLabel}: ${percentage}%`}
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>
    </CourseCard>
  );
}

export default function DashboardHome({ data }: { data: DashboardData }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'published' | 'drafts'>('all');
  const [modal, setModal] = useState<null | 'course' | 'video' | 'announcement'>(null);

  const { user, isPlatformAdmin, isAdmin } = data;
  const [namePending, setNamePending] = useState(Boolean(user.needsNameUpdate));
  const [nameModalOpen, setNameModalOpen] = useState(Boolean(user.needsNameUpdate));
  const [greetingName, setGreetingName] = useState(user.firstName);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.courses.filter((c) => {
      if (tab === 'published' && !c.isPublished) return false;
      if (tab === 'drafts' && c.isPublished) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q) ||
        c.departmentLabel.toLowerCase().includes(q)
      );
    });
  }, [data.courses, query, tab]);

  const showSetup = (isAdmin || user.role === 'LECTURER') && !data.setup.hasPublished;
  const tabs: { key: typeof tab; label: string; count: number }[] = [
    { key: 'all', label: 'All Courses', count: data.publishedCount + data.draftCount },
    { key: 'published', label: 'Published', count: data.publishedCount },
    { key: 'drafts', label: 'Drafts', count: data.draftCount },
  ];

  const subtitle = isPlatformAdmin
    ? 'Platform-wide view — every institution, course and user in one place.'
    : isAdmin
      ? `Managing ${user.scopeLabel}${user.institutionVerified ? ' · Verified institution' : ''}.`
      : user.role === 'STUDENT'
        ? 'Pick up where you left off — your courses, materials and results.'
        : 'Your teaching workspace at a glance.';

  return (
    <div className="mx-auto w-full max-w-wide space-y-5 bg-background px-3 py-4 sm:px-4 lg:px-6">
      {namePending ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold">Please update your real name</p>
            <p className="mt-0.5 text-xs opacity-90">
              Your account does not have your real name yet. Update it now before enrolling in courses or taking assessments.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNameModalOpen(true)}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            Update Name <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* ── Hero ─────────────────────────────────────────── */}
      <GreetingHeroBanner
        greetingName={greetingName}
        roleLabel={user.roleLabel}
        scopeLabel={user.scopeLabel}
        institutionVerified={user.institutionVerified}
        isPlatformAdmin={isPlatformAdmin}
        isAdmin={isAdmin}
        subtitle={subtitle}
        actions={
          isAdmin ? (
            <>
              <button type="button" onClick={() => setModal('course')} className={heroPrimaryBtn}>
                <Plus className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Create Course
              </button>
              <button type="button" onClick={() => setModal('video')} className={heroOutlineBtn}>
                <Video className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Add Video
              </button>
              <button type="button" onClick={() => setModal('announcement')} className={heroOutlineBtn}>
                <Plus className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> New Announcement
              </button>
            </>
          ) : user.role === 'LECTURER' || user.role === 'TUTOR' ? (
            <>
              <Link href="/materials/contribute" className={heroPrimaryBtn}>
                <Upload className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Upload Material
              </Link>
              <button type="button" onClick={() => setModal('video')} className={heroOutlineBtn}>
                <Video className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Add Video
              </button>
              <Link href={user.role === 'LECTURER' ? '/lecturer/quizzes/new' : '/tutor/quizzes'} className={heroOutlineBtn}>
                <FileQuestion className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Create Assessment
              </Link>
            </>
          ) : (
            <>
              <Link href="/student/ai" className={heroPrimaryBtn}>
                <MessageSquare className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Ask AI Assistant
              </Link>
              <Link href="/student/flashcards" className={heroOutlineBtn}>
                <Layers className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Flashcards
              </Link>
              <Link href="/student/past-papers" className={heroOutlineBtn}>
                <FileText className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" /> Past Papers
              </Link>
            </>
          )
        }
      />

      {/* ── KPI row: 4 compact boxes in one row on mobile, full cards on sm+/lg+ ── */}
      <section className="grid grid-cols-4 gap-1.5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4" aria-label="Key metrics">
        {data.kpis.map((kpi) => {
          const { Icon, tint } = KPI_ICONS[kpi.icon];
          const mobileLabel =
            kpi.icon === 'courses'
              ? 'Courses'
              : kpi.icon === 'students'
                ? kpi.label === 'My Enrollments'
                  ? 'Enrolled'
                  : 'Students'
                : kpi.icon === 'materials'
                  ? 'Materials'
                  : 'Assess.';
          return (
            <div
              key={kpi.label}
              className={`${cardCls} group transition hover:border-primary/40 hover:shadow-sm`}
            >
              {/* Mobile: compact vertical stat box (4 in a row), full box tappable */}
              <Link
                href={kpi.href}
                className="flex flex-col items-center rounded-2xl px-2 py-2.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
              >
                <span className={`flex h-7 w-7 items-center justify-center rounded-full ${tint} transition group-hover:bg-primary/10 group-hover:text-primary`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <p className="mt-1.5 text-lg font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {kpi.value.toLocaleString()}
                </p>
                <p className="mt-1 w-full truncate text-[10px] font-medium text-muted-foreground group-hover:text-foreground">
                  {mobileLabel}
                </p>
              </Link>

              {/* Tablet / Desktop: full metric card with clickable header + direct sub-links */}
              <div className="hidden flex-col justify-between p-4 sm:flex">
                <Link
                  href={kpi.href}
                  className="flex items-start justify-between gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-muted-foreground transition group-hover:text-primary">
                      {kpi.label}
                    </p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      {kpi.value.toLocaleString()}
                    </p>
                  </div>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tint} transition group-hover:bg-primary/10 group-hover:text-primary`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>

                {kpi.subLinks && kpi.subLinks.length > 0 ? (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-muted-foreground">
                    {kpi.subLinks.map((sub, idx) => (
                      <span key={sub.label} className="inline-flex items-center gap-1">
                        {idx > 0 ? <span aria-hidden="true">·</span> : null}
                        <Link
                          href={sub.href}
                          className="rounded transition hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {sub.label}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : (
                  <Link
                    href={kpi.href}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-primary"
                  >
                    <span>{kpi.subLabel}</span>
                    <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* ── Main split ───────────────────────────────────── */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {showSetup ? (
            <section className={`${cardCls} p-5`} aria-label="Quick setup checklist">
              <h2 className="text-base font-bold text-foreground">Quick setup checklist</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Finish these steps to launch your space on A+ Mentality.</p>
              <ul className="mt-4 space-y-3">
                {[
                  { done: data.setup.hasProgramme, label: 'Add a programme', hint: 'Courses live under programmes.', href: data.programmesHref, cta: 'Open programmes' },
                  { done: data.setup.hasPublished, label: 'Publish your first course', hint: 'Students can only enroll in published courses.', action: () => setModal('course'), cta: 'Create course' },
                  { done: data.setup.hasVideo, label: 'Add a learning video', hint: 'Attach a YouTube, external or uploaded video.', action: () => setModal('video'), cta: 'Add video' },
                  { done: data.setup.hasAnnouncement, label: 'Post an announcement', hint: 'Tell students what is new.', action: () => setModal('announcement'), cta: 'New announcement' },
                ].map((step) => (
                  <li key={step.label} className="flex items-center justify-between gap-3">
                    <span className="flex items-start gap-2.5">
                      {step.done ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-border" aria-hidden="true" />
                      )}
                      <span>
                        <span className={`block text-sm font-semibold ${step.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{step.label}</span>
                        <span className="block text-xs text-muted-foreground">{step.hint}</span>
                      </span>
                    </span>
                    {!step.done ? (
                      step.href ? (
                        <Link href={step.href} className="shrink-0 text-sm font-semibold text-primary hover:text-primary-hover hover:underline">
                          {step.cta}
                        </Link>
                      ) : (
                        <button type="button" onClick={step.action} className="shrink-0 text-sm font-semibold text-primary hover:text-primary-hover hover:underline">
                          {step.cta}
                        </button>
                      )
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Course catalog */}
          <section aria-label="Active course catalog">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-bold text-foreground">Active Course Catalog</h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search courses, codes, or departments..."
                  aria-label="Search courses"
                  className="h-10 w-full rounded-xl border border-control-border bg-input pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground transition focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Filter courses by status">
              {tabs.map((t) => {
                const isActive = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setTab(t.key)}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums ${
                        isActive ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filtered.length === 0 ? (
              <div className={`${cardCls} mt-4 px-5 py-10 text-center`}>
                <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {data.courses.length === 0 ? 'No courses in scope yet' : 'No courses match your search'}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                  {data.courses.length === 0
                    ? isAdmin || user.role === 'LECTURER'
                      ? 'Create your first course and it will appear here instantly.'
                      : 'Courses for your institution, year and period will appear here once published.'
                    : 'Try a different title, course code or department.'}
                </p>
                {data.courses.length === 0 && isAdmin ? (
                  <button type="button" onClick={() => setModal('course')} className={`${primaryBtn} mt-4`}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Create Course
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {filtered.map((c) => (
                  <DashboardCourseCard key={c.id} course={c} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          {isAdmin ? (
            <section className={`${cardCls} p-5`} aria-label="Pending approvals">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Pending Approvals
                </h2>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    data.pendingTotal > 0
                      ? 'bg-warning-bg text-amber-800 dark:text-warning'
                      : 'bg-success-bg text-emerald-800 dark:text-success'
                  }`}
                >
                  {data.pendingTotal} Pending
                </span>
              </div>
              {data.pendingApprovals.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">You are all caught up — no tutor applications, requests, changes or materials are waiting for review.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {data.pendingApprovals.map((item) => (
                    <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.kind} · {item.detail} · {relativeTime(item.createdAt)}
                        </p>
                      </div>
                      <Link href={item.href} className="shrink-0 text-sm font-semibold text-primary hover:underline">
                        Review
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {data.tutorInfo ? (
            <section className={`${cardCls} p-5`} aria-label="Tutor status">
              <h2 className="text-base font-bold text-foreground">Tutor Status</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Application</dt>
                  <dd className="font-semibold text-foreground">{data.tutorInfo.applicationStatus ?? 'Approved profile'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Pending requests</dt>
                  <dd className="font-semibold text-foreground">{data.tutorInfo.pendingRequests}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Course specialties</dt>
                  <dd className="font-semibold text-foreground">{data.tutorInfo.specialtyCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Verification</dt>
                  <dd className="font-semibold text-foreground">{data.tutorInfo.isVerified ? 'Verified' : 'Not verified'}</dd>
                </div>
              </dl>
              <Link href="/tutor/requests" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                View tutoring requests <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>
          ) : null}

          <section className={`${cardCls} p-5`} aria-label="Announcements and banners">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" /> Announcements
              </h2>
              <Link href={data.announcementsHref} className="shrink-0 text-sm font-semibold text-primary hover:underline">
                View All
              </Link>
            </div>
            {data.announcements.length === 0 && data.banners.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No announcements yet. New posts from your institution will appear here.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {data.banners.map((b) => (
                  <li key={b.id} className="rounded-xl border border-border bg-primary-light p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" /> Banner · {relativeTime(b.createdAt)}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-foreground">{b.title}</p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{b.message}</p>
                  </li>
                ))}
                {data.announcements.map((a) => (
                  <li key={a.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{a.title}</p>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-caption font-semibold text-muted-foreground">{a.audienceLabel}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{a.content}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" aria-hidden="true" /> {relativeTime(a.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.snapshot ? (
            <section className={`${cardCls} p-5`} aria-label={data.snapshot.title}>
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                {isPlatformAdmin ? <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />}
                {data.snapshot.title}
              </h2>
              <dl className="mt-3 space-y-2">
                {data.snapshot.lines.map((line) => (
                  <div key={line.label} className="flex items-center justify-between gap-3 text-sm">
                    <dt className="text-muted-foreground">{line.label}</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{line.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                {data.snapshot.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-accent"
                  >
                    {l.label} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ))}
              </div>
              {isPlatformAdmin ? (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Platform metrics your team can share with university partners and sponsors — live from the database, never estimates.
                </p>
              ) : null}
            </section>
          ) : null}

          {user.role !== 'STUDENT' ? (
            <section className={`${cardCls} p-5`} aria-label="Recent activity">
              <h2 className="text-base font-bold text-foreground">Recent Activity</h2>
              {data.activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No activity in scope yet — the latest courses, uploads, submissions and signups will stream here.</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {data.activity.map((a) => (
                    <li key={a.id} className="flex gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        {a.kind === 'course' ? <BookOpen className="h-4 w-4" aria-hidden="true" />
                          : a.kind === 'video' ? <Video className="h-4 w-4" aria-hidden="true" />
                          : a.kind === 'signup' ? <Users className="h-4 w-4" aria-hidden="true" />
                          : a.kind === 'announcement' ? <Megaphone className="h-4 w-4" aria-hidden="true" />
                          : a.kind === 'submission' ? <ClipboardList className="h-4 w-4" aria-hidden="true" />
                          : <FileText className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{a.label}</p>
                        <p className="truncate text-xs text-muted-foreground">{a.detail}</p>
                        <p className="text-xs text-muted-foreground">{relativeTime(a.at)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {modal === 'course' ? (
        <CreateCourseModal programmes={data.programmes} programmesHref={data.programmesHref} onClose={() => setModal(null)} />
      ) : null}
      {modal === 'video' ? <AddVideoModal courses={data.videoCourseOptions} onClose={() => setModal(null)} /> : null}
      {modal === 'announcement' ? (
        <CreateAnnouncementModal
          isPlatformAdmin={isPlatformAdmin}
          institutionName={user.institutionName}
          institutions={data.institutions}
          onClose={() => setModal(null)}
        />
      ) : null}
      <UpdateRealNameModal
        open={nameModalOpen}
        onClose={() => setNameModalOpen(false)}
        onUpdated={(first) => {
          setGreetingName(first);
          setNamePending(false);
        }}
      />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-wide space-y-5 px-3 py-4 sm:px-4 lg:px-6" role="status" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-36 animate-pulse rounded-2xl bg-muted" />
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[78px] sm:h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-4 lg:col-span-2 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
          <div className="h-64 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    </div>
  );
}
