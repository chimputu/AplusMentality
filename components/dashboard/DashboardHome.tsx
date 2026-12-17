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
  ExternalLink,
  Megaphone,
  GraduationCap,
  Sparkles,
  FileText,
  ShieldCheck,
  Building2,
  Box,
  Globe2,
  CheckCircle2,
  Circle,
  ArrowRight,
  Clock,
  BadgeCheck,
  Upload,
  FileQuestion,
  BellRing,
} from 'lucide-react';
import type { DashboardData, DashboardCourse } from '@/lib/dashboard/get-dashboard-data';
import { CreateCourseModal, AddVideoModal, CreateAnnouncementModal } from './DashboardModals';

// NOTE: cards in this file are hardcoded bg-white with no dark variant, so
// text on them must NOT use dark: variants (e.g. dark:text-muted-foreground renders
// on white in dark mode and fails contrast). Headings placed directly on the
// page <main> (dark:bg-slate-950) are the exception and need dark:text-*.
const cardCls = 'rounded-2xl border border-slate-200 bg-white shadow-xs';
const primaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const outlineBtn =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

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
  courses: { Icon: BookOpen, tint: 'bg-primary-light text-primary' },
  students: { Icon: Users, tint: 'bg-emerald-50 text-emerald-600' },
  materials: { Icon: Library, tint: 'bg-amber-50 text-warning' },
  assessments: { Icon: ClipboardList, tint: 'bg-violet-50 text-violet-600' },
} as const;

function CourseCard({ course }: { course: DashboardCourse }) {
  const [imgBroken, setImgBroken] = useState(false);
  const { percentage, completedItems, totalItems, label: progressLabel } = course.progress;
  const stats = [
    { Icon: Video, count: course.counts.videos, title: 'Videos' },
    { Icon: Presentation, count: course.counts.slides, title: 'Lecture Slides' },
    { Icon: HelpCircle, count: course.counts.quizzes + course.counts.tests + course.counts.assessments, title: 'Quizzes' },
    { Icon: FileText, count: course.counts.assignments + course.counts.pastPapers, title: 'Assignments & Past Papers' },
  ];

  return (
    <article className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md">
      <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-600">
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <GraduationCap className="h-10 w-10 text-white/25" />
        </div>
        {course.thumbnail && !imgBroken ? (
          // Plain <img>: course thumbnails come from many hosts, not only next/image remotePatterns.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={course.thumbnail}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            onError={() => setImgBroken(true)}
          />
        ) : null}
        <span
          className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold ${
            course.isPublished ? 'bg-emerald-50/95 text-emerald-700' : 'bg-amber-50/95 text-warning'
          }`}
        >
          {course.isPublished ? <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" /> : null}
          {course.isPublished ? 'Published' : 'Draft'}
        </span>
        <span className="absolute top-3.5 right-3.5 rounded-full border border-white/20 bg-slate-900/30 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
          {course.code}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 truncate font-semibold tracking-wide text-primary uppercase">{course.departmentLabel}</span>
          <span className="flex shrink-0 items-center gap-1.5 font-medium whitespace-nowrap text-muted-foreground">
            <Users className="h-4 w-4" aria-hidden="true" /> {course.enrolledCount} Enrolled
          </span>
        </div>

        <div>
          <h3 className="line-clamp-1 text-lg font-bold text-slate-900">{course.title}</h3>
          {course.instructorName ? (
            <div className="mt-2 flex items-center gap-2.5">
              {course.instructorImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={course.instructorImage} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" loading="lazy" />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary">
                  {initials(course.instructorName)}
                </span>
              )}
              <span className="truncate text-sm text-muted-foreground">{course.instructorName}</span>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-4 rounded-xl border border-slate-100 bg-slate-50 px-2 py-2.5 text-sm font-semibold text-slate-800">
          {stats.map(({ Icon, count, title }) => (
            <span key={title} title={title} className="flex items-center justify-center gap-1.5 tabular-nums">
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {count}
            </span>
          ))}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              {progressLabel}
            </span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {completedItems !== null && totalItems !== null
                ? `${percentage}% · ${completedItems}/${totalItems}`
                : `${percentage}%`}
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${progressLabel}: ${percentage}%`}
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${percentage >= 100 ? 'bg-emerald-500' : 'bg-primary'}`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 px-4 pt-3 pb-4">
        <Link
          href={course.manageHref}
          className="flex h-9 items-center justify-center rounded-xl bg-primary px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-primary-hover"
        >
          Manage Course
        </Link>
        <Link
          href={course.materialsHref}
          className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold whitespace-nowrap text-slate-800 transition-colors hover:bg-slate-50"
        >
          Materials <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export default function DashboardHome({ data }: { data: DashboardData }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'published' | 'drafts'>('all');
  const [modal, setModal] = useState<null | 'course' | 'video' | 'announcement'>(null);

  const { user, isPlatformAdmin, isAdmin } = data;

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
    <div className="mx-auto w-full max-w-wide space-y-5 px-3 py-4 sm:px-4 lg:px-6">
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className={`${cardCls} p-6 sm:p-7`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Welcome back, {user.firstName}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  isPlatformAdmin ? 'bg-slate-900 text-white' : isAdmin ? 'bg-primary text-white' : 'bg-primary-light text-primary'
                }`}
              >
                {isPlatformAdmin ? <Box className="h-3.5 w-3.5" aria-hidden="true" /> : isAdmin ? <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                {user.roleLabel}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  isPlatformAdmin ? 'bg-blue-50 text-blue-900' : 'bg-slate-100 text-muted-foreground'
                }`}
              >
                {user.scopeLabel}
              </span>
              {user.institutionVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                </span>
              ) : null}
            </div>
            <p className="mt-2.5 max-w-xl text-sm text-slate-600">{subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            {isAdmin ? (
              <>
                <button type="button" onClick={() => setModal('course')} className={primaryBtn}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> Create Course
                </button>
                <button type="button" onClick={() => setModal('video')} className={outlineBtn}>
                  <Video className="h-4 w-4" aria-hidden="true" /> Add Video
                </button>
                <button type="button" onClick={() => setModal('announcement')} className={outlineBtn}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> New Announcement
                </button>
              </>
            ) : user.role === 'LECTURER' || user.role === 'TUTOR' ? (
              <>
                <Link href="/materials/contribute" className={primaryBtn}>
                  <Upload className="h-4 w-4" aria-hidden="true" /> Upload Material
                </Link>
                <button type="button" onClick={() => setModal('video')} className={outlineBtn}>
                  <Video className="h-4 w-4" aria-hidden="true" /> Add Video
                </button>
                <Link href={user.role === 'LECTURER' ? '/lecturer/quizzes/new' : '/tutor/quizzes'} className={outlineBtn}>
                  <FileQuestion className="h-4 w-4" aria-hidden="true" /> Create Assessment
                </Link>
              </>
            ) : (
              <>
                <Link href="/student/ai" className={primaryBtn}>
                  <Sparkles className="h-4 w-4" aria-hidden="true" /> Ask AI Assistant
                </Link>
                <Link href="/student/past-papers" className={outlineBtn}>
                  <FileText className="h-4 w-4" aria-hidden="true" /> Browse Past Papers
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ── KPI row ──────────────────────────────────────── */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Key metrics">
        {data.kpis.map((kpi) => {
          const { Icon, tint } = KPI_ICONS[kpi.icon];
          return (
            <div key={kpi.label} className={`${cardCls} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-muted-foreground">{kpi.label}</p>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{kpi.value.toLocaleString()}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{kpi.subLabel}</p>
                </div>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tint}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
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
              <h2 className="text-base font-bold text-slate-900">Quick setup checklist</h2>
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
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
                      )}
                      <span>
                        <span className={`block text-sm font-semibold ${step.done ? 'text-muted-foreground line-through' : 'text-slate-900'}`}>{step.label}</span>
                        <span className="block text-xs text-muted-foreground">{step.hint}</span>
                      </span>
                    </span>
                    {!step.done ? (
                      step.href ? (
                        <Link href={step.href} className="shrink-0 text-sm font-semibold text-primary hover:underline">
                          {step.cta}
                        </Link>
                      ) : (
                        <button type="button" onClick={step.action} className="shrink-0 text-sm font-semibold text-primary hover:underline">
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
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-blue-100">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, code or department…"
                  aria-label="Search courses"
                  className="w-full min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-muted-foreground focus:outline-none sm:w-64"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Filter courses by status">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex min-h-11 items-center rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    tab === t.key ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-muted-foreground hover:bg-slate-50'
                  }`}
                >
                  {t.label} <span className={tab === t.key ? 'text-slate-300' : 'text-muted-foreground'}>· {t.count}</span>
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className={`${cardCls} mt-4 px-5 py-10 text-center`}>
                <BookOpen className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-slate-900">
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
                  <CourseCard key={c.id} course={c} />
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
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Pending Approvals
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    data.pendingTotal > 0 ? 'bg-amber-50 text-warning' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {data.pendingTotal} Pending
                </span>
              </div>
              {data.pendingApprovals.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">You are all caught up — no tutor applications, requests, changes or materials are waiting for review.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {data.pendingApprovals.map((item) => (
                    <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.label}</p>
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
              <h2 className="text-base font-bold text-slate-900">Tutor Status</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Application</dt>
                  <dd className="font-semibold text-slate-900">{data.tutorInfo.applicationStatus ?? 'Approved profile'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Pending requests</dt>
                  <dd className="font-semibold text-slate-900">{data.tutorInfo.pendingRequests}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Course specialties</dt>
                  <dd className="font-semibold text-slate-900">{data.tutorInfo.specialtyCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Verification</dt>
                  <dd className="font-semibold text-slate-900">{data.tutorInfo.isVerified ? 'Verified' : 'Not verified'}</dd>
                </div>
              </dl>
              <Link href="/tutor/requests" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                View tutoring requests <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>
          ) : null}

          <section className={`${cardCls} p-5`} aria-label="Announcements and banners">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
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
                  <li key={b.id} className="rounded-xl border border-blue-100 bg-primary-light p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" /> Banner · {relativeTime(b.createdAt)}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{b.title}</p>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{b.message}</p>
                  </li>
                ))}
                {data.announcements.map((a) => (
                  <li key={a.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{a.title}</p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-caption font-semibold text-muted-foreground">{a.audienceLabel}</span>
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
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                {isPlatformAdmin ? <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />}
                {data.snapshot.title}
              </h2>
              <dl className="mt-3 space-y-2">
                {data.snapshot.lines.map((line) => (
                  <div key={line.label} className="flex items-center justify-between gap-3 text-sm">
                    <dt className="text-muted-foreground">{line.label}</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">{line.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {data.snapshot.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-slate-200"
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

          <section className={`${cardCls} p-5`} aria-label="Recent activity">
            <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
            {data.activity.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No activity in scope yet — the latest courses, uploads, submissions and signups will stream here.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {data.activity.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-muted-foreground">
                      {a.kind === 'course' ? <BookOpen className="h-4 w-4" aria-hidden="true" />
                        : a.kind === 'video' ? <Video className="h-4 w-4" aria-hidden="true" />
                        : a.kind === 'signup' ? <Users className="h-4 w-4" aria-hidden="true" />
                        : a.kind === 'announcement' ? <Megaphone className="h-4 w-4" aria-hidden="true" />
                        : a.kind === 'submission' ? <ClipboardList className="h-4 w-4" aria-hidden="true" />
                        : <FileText className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{a.label}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.detail}</p>
                      <p className="text-xs text-muted-foreground">{relativeTime(a.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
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
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-wide space-y-5 px-3 py-4 sm:px-4 lg:px-6" role="status" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-4 lg:col-span-2 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    </div>
  );
}
