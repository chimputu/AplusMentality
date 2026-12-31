'use client';

import {
  Megaphone,
  Video,
  Calendar,
  Bell,
  Film,
  User,
  ChevronRight,
  BookOpen,
  HelpCircle,
  ClipboardList,
  GraduationCap,
  School,
  Compass,
} from 'lucide-react';
import Link from 'next/link';
import BannerCarousel from '@/components/banner-carousel';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

interface Announcement {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: { name: string | null };
}

interface VideoItem {
  id: string;
  title: string;
  description: string | null;
  url: string;
  source?: string | null;
  youtubeId?: string | null;
  createdAt: string;
  uploader: { name: string | null };
}

interface StudentContentProps {
  announcements: Announcement[];
  videos: VideoItem[];
  displayName: string;
  searchQuery?: string;
  institutionId?: string;
  universityName?: string | null;
  universityCode?: string | null;
  programmeName?: string | null;
  year?: number | null;
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]+)/,
    /(?:youtu\.be\/)([\w-]+)/,
    /(?:youtube\.com\/embed\/)([\w-]+)/,
  ];
  for (const p of patterns) {
    const match = url.match(p);
    if (match) return match[1];
  }
  return null;
}

// ✅ Deterministic date formatter — same output on server and client
function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// ✅ Deterministic short date formatter for announcements
function formatShortDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-GB', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const isThisWeek = (dateString: string) => {
  const date = new Date(dateString);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  return date >= weekAgo;
};

function StatCard({
  value,
  label,
  icon,
}: {
  value: number;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center justify-between">
      <div>
        <p className="text-3xl font-bold text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground mt-1">{label}</p>
      </div>
      <div className="p-3 bg-muted rounded-xl">{icon}</div>
    </div>
  );
}

export default function StudentContent({
  announcements,
  videos,
  displayName,
  searchQuery,
  institutionId,
  universityName,
  universityCode,
  programmeName,
  year,
}: StudentContentProps) {
  const origin = useWindowOrigin();
  const q = (searchQuery || '').toLowerCase();

  const filteredVideos = videos.filter(
    (v) =>
      v.title.toLowerCase().includes(q) ||
      (v.description?.toLowerCase() || '').includes(q)
  );

  const filteredAnnouncements = announcements.filter(
    (a) =>
      a.title.toLowerCase().includes(q) ||
      a.content.toLowerCase().includes(q)
  );

  const isYouTube = (video: VideoItem) => {
    if (video.source === 'youtube') return true;
    if (video.youtubeId) return true;
    return video.url?.includes('youtube.com') || video.url?.includes('youtu.be');
  };

  const newThisWeek =
    announcements.filter((a) => isThisWeek(a.createdAt)).length +
    videos.filter((v) => isThisWeek(v.createdAt)).length;

  const initial = displayName?.charAt(0)?.toUpperCase() || 'S';

  const actions = [
    {
      icon: <BookOpen className="w-6 h-6 text-primary" />,
      bg: 'bg-primary-light',
      title: 'My Courses',
      subtitle: 'Continue learning',
      href: '/student/courses',
    },
    {
      icon: <Video className="w-6 h-6 text-destructive" />,
      bg: 'bg-red-50',
      title: 'Watch Videos',
      subtitle: 'Learn visually',
      href: '/student/videos',
    },
    {
      icon: <HelpCircle className="w-6 h-6 text-purple-500" />,
      bg: 'bg-purple-50',
      title: 'Take Quizzes',
      subtitle: 'Test your knowledge',
      href: '/student/quizzes',
    },
    {
      icon: <ClipboardList className="w-6 h-6 text-green-500" />,
      bg: 'bg-green-50',
      title: 'Assignments',
      subtitle: 'Submit your work',
      href: '/student/assignments',
    },
    {
      icon: <GraduationCap className="w-6 h-6 text-primary" />,
      bg: 'bg-primary-light',
      title: 'Apply as Tutor',
      subtitle: 'Share your knowledge',
      href: '/apply-as-tutor',
    },
    {
      icon: <Compass className="w-6 h-6 text-indigo-500" />,
      bg: 'bg-indigo-50',
      title: 'Explore Universities',
      subtitle: 'Browse other institutions',
      href: '/explore',
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* Announcements Banner */}
      <BannerCarousel placement="DASHBOARD" institutionId={institutionId} />

      {/* Hero Banner */}
      <div className="w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-blue-50/60 p-5 text-foreground shadow-sm sm:p-6 dark:border-border dark:from-card dark:via-card dark:to-slate-800/50">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-semibold tracking-wider text-primary uppercase">
                Welcome Back
              </span>
            </div>
            <h1 className="text-3xl font-bold text-foreground md:text-4xl">
              Hello, {displayName}!
            </h1>
            {(universityName || programmeName || year) && (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {universityName && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 shadow-2xs dark:border-border dark:bg-muted/60">
                    <School className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-sm font-medium text-foreground">
                      {universityName}
                      {universityCode && (
                        <span className="ml-1 text-muted-foreground">({universityCode})</span>
                      )}
                    </span>
                  </div>
                )}
                {programmeName && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 shadow-2xs dark:border-border dark:bg-muted/60">
                    <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-sm font-medium text-foreground">{programmeName}</span>
                  </div>
                )}
                {year && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 shadow-2xs dark:border-border dark:bg-muted/60">
                    <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-foreground">Year {year}</span>
                  </div>
                )}
              </div>
            )}
            <p className="mt-3 text-sm text-muted-foreground md:text-base">
              Stay updated with the latest announcements and videos from your mentors.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-blue-200/80 bg-blue-50/80 px-4 py-2.5 dark:border-blue-500/30 dark:bg-blue-500/10">
              <Bell className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-blue-900 dark:text-blue-200">
                {newThisWeek} new this week
              </span>
            </div>
          </div>

          <div className="hidden h-16 w-16 flex-shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 sm:flex md:h-20 md:w-20 dark:border-primary/30 dark:bg-primary/15">
            <span className="text-2xl font-bold text-primary md:text-3xl">{initial}</span>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        <StatCard
          value={filteredAnnouncements.length}
          label="Announcements"
          icon={<Megaphone className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground dark:text-foreground" />}
        />
        <StatCard
          value={filteredVideos.length}
          label="Videos"
          icon={<Video className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground dark:text-foreground" />}
        />
        <StatCard
          value={newThisWeek}
          label="This Week"
          icon={<Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground dark:text-foreground" />}
        />
      </div>

      {/* Action Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {actions.map((action) => (
          <Link
            key={action.title}
            href={action.href}
            className="min-w-0 group rounded-xl border border-slate-200/80 bg-white p-3 sm:p-5 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <div
              className={`w-9 h-9 sm:w-12 sm:h-12 ${action.bg} rounded-lg sm:rounded-xl flex items-center justify-center mb-2 sm:mb-3`}
            >
              {action.icon}
            </div>
            <h3 className="truncate font-semibold text-foreground text-xs sm:text-sm">
              {action.title}
            </h3>
            <p className="truncate text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {action.subtitle}
            </p>
          </Link>
        ))}
      </div>

      {/* Available Videos */}
      <section className="bg-card rounded-2xl shadow-sm border border-border p-5 md:p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-foreground" />
            <h2 className="text-lg md:text-xl font-semibold text-foreground">
              Available Videos
            </h2>
          </div>
          <Link
            href="/student/videos"
            className="text-sm text-primary hover:text-primary dark:text-primary font-medium"
          >
            View all →
          </Link>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Video className="w-12 h-12 mx-auto mb-3 text-foreground dark:text-muted-foreground" />
            <p>
              {searchQuery
                ? 'No videos match your search.'
                : 'No videos available yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredVideos.slice(0, 4).map((video) => {
              const yt = isYouTube(video);
              const ytId = video.youtubeId || extractYouTubeId(video.url);

              return (
                <div
                  key={video.id}
                  className="flex h-[320px] flex-col rounded-2xl overflow-hidden border border-slate-200/80 bg-white shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div className="relative h-[64%] w-full shrink-0 bg-black">
                    {yt && ytId ? (
                      <iframe
                        src={youtubeSrcWithOrigin(`https://www.youtube.com/embed/${ytId}?rel=0&playsinline=1`, origin)}
                        title={video.title}
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="absolute top-0 left-0 w-full h-full"
                      />
                    ) : (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={video.url}
                        className="absolute top-0 left-0 w-full h-full"
                      />
                    )}
                  </div>
                  <div className="flex h-[36%] flex-col justify-between p-3">
                    <div className="min-h-0">
                      <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">
                        {video.title}
                      </h3>
                      {video.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {video.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
                      {yt && (
                        <span className="inline-flex shrink-0 items-center gap-1 bg-red-600 text-white px-2 py-0.5 rounded text-[10px] font-semibold">
                          <Film className="w-3 h-3" />
                          YouTube
                        </span>
                      )}
                      <span className="flex items-center gap-1 truncate">
                        <User className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {video.uploader?.name || 'Unknown'} •{' '}
                          {formatDate(video.createdAt)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Latest Announcements */}
      <section className="bg-card rounded-2xl shadow-sm border border-border p-5 md:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-foreground" />
            <h2 className="text-lg md:text-xl font-semibold text-foreground">
              Latest Announcements
            </h2>
          </div>
          <Link
            href="/student/announcements"
            className="text-sm text-primary hover:text-primary dark:text-primary font-medium"
          >
            View all →
          </Link>
        </div>

        {filteredAnnouncements.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Megaphone className="w-12 h-12 mx-auto mb-3 text-foreground dark:text-muted-foreground" />
            <p>
              {searchQuery
                ? 'No announcements match your search.'
                : 'No announcements yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAnnouncements.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="border border-border rounded-xl p-4 hover:bg-muted /50 transition group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground">
                      {a.title}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {a.author.name || 'Unknown'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatShortDate(a.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground dark:text-foreground mt-2 line-clamp-2">
                      {a.content}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-foreground dark:text-muted-foreground group-hover:text-primary transition flex-shrink-0 mt-1" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}