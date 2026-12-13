'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { UserButton, useUser, OrganizationSwitcher } from '@clerk/nextjs';
import {
  Activity,
  LayoutDashboard,
  Megaphone,
  Video,
  Users,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Mic,
  BookOpen,
  FileText,
  ClipboardList,
  GraduationCap,
  Settings,
  HelpCircle,
  LogOut,
  Presentation,
  FileQuestion,
  FileCheck,
  ListTodo,
  Award,
  Upload,
  MessageSquare,
  Building2,
  Compass,
  Star,
  Download,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import NotificationBell from './NotificationBell';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import MobileTabBar from './mobile-tab-bar';
import { SearchInput } from '@/components/ui/search-input';
import { PostAuthTransition } from '@/components/auth/post-auth-transition';
import { AssistantSidebarContent } from '@/components/assistant/assistant-sidebar-content';
import { OfflineDetector } from './offline-detector';
import { Logo } from '@/components/Logo';
import { StickyBanner } from '@/components/ui/sticky-banner';
import type { Role } from '@/generated/prisma/client';

interface AnnouncementData {
  id: string;
  title: string;
  message: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  variant: string;
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  role: Role;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  announcement?: AnnouncementData | null;
  institutionName?: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: string;
  roles?: string[];
  badge?: string;
}

function roleLabel(role: string) {
  const labels: Record<string, string> = {
    SUPER_ADMIN: 'Platform Owner',
    ADMIN: 'Admin',
    LECTURER: 'Lecturer',
    TUTOR: 'Tutor',
    STUDENT: 'Student',
  };
  return labels[role] ?? role;
}

export default function DashboardLayout({
  children,
  role,
  searchQuery = '',
  onSearchChange,
  announcement,
  institutionName,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  // The AI Assistant view is a focused workspace: the Organisation scope
  // section is hidden in the sidebar there, and <main> drops its page
  // padding so the chat occupies the full workspace area.
  const isAssistantPage = pathname?.startsWith('/assistant') ?? false;
  const { user } = useUser();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setIsMobileMenuOpen(false);
    };
    const desktopQuery = window.matchMedia('(min-width: 1024px)');

    window.addEventListener('keydown', closeOnEscape);
    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      desktopQuery.removeEventListener('change', closeOnDesktop);
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (localSearch.length >= 2) {
      const fetchResults = async () => {
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(localSearch)}`);
          if (res.ok) {
            const data = await res.json();
            setSearchResults(Array.isArray(data) ? data : []);
          }
        } catch (error) {
          console.error('Search error:', error);
        }
      };
      
      const timer = setTimeout(fetchResults, 300);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [localSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Admin Navigation Items
  const adminNavItems: NavItem[] = [
    { 
      href: '/admin', 
      label: 'Dashboard', 
      icon: LayoutDashboard,
      section: 'Overview'
    },
    { 
      href: '/admin/banners', 
      label: 'Banners', 
      icon: Megaphone,
      section: 'Communication'
    },
    { 
      href: '/admin/announcements', 
      label: 'Announcements', 
      icon: Megaphone,
      section: 'Communication'
    },
    { 
      href: '/admin/courses', 
      label: 'Courses', 
      icon: BookOpen,
      section: 'Content'
    },
    { 
      href: '/admin/uploads', 
      label: 'Uploads', 
      icon: Upload,
      section: 'Content'
    },
    { 
      href: '/admin/videos', 
      label: 'Videos', 
      icon: Video,
      section: 'Content'
    },
    { 
      href: '/admin/lecture-slides', 
      label: 'Lecture Slides', 
      icon: Presentation,
      section: 'Content'
    },
    { 
      href: '/admin/past-papers', 
      label: 'Past Papers', 
      icon: FileText,
      section: 'Content'
    },
    { 
      href: '/admin/assessments', 
      label: 'Assessments', 
      icon: FileCheck,
      section: 'Assessments'
    },
    { 
      href: '/admin/questions', 
      label: 'Questions', 
      icon: HelpCircle,
      section: 'Assessments'
    },
    { 
      href: '/admin/assignments', 
      label: 'Assignments', 
      icon: ClipboardList,
      section: 'Assessments'
    },
    { 
      href: '/admin/quizzes', 
      label: 'Quizzes', 
      icon: FileQuestion,
      section: 'Assessments'
    },
    { 
      href: '/admin/tests', 
      label: 'Tests', 
      icon: FileText,
      section: 'Assessments'
    },
    { 
      href: '/admin/submissions', 
      label: 'Submissions', 
      icon: ListTodo,
      section: 'Assessments'
    },
    { 
      href: '/admin/tutors', 
      label: 'Tutors', 
      icon: Users,
      section: 'Management'
    },
    { 
      href: '/admin/lecturers', 
      label: 'Lecturers', 
      icon: GraduationCap,
      section: 'Management'
    },
    { 
      href: '/admin/tutor-requests', 
      label: 'Tutor Requests', 
      icon: MessageSquare,
      section: 'Management'
    },
    { 
      href: '/admin/tutor-applications', 
      label: 'Tutor Applications', 
      icon: GraduationCap,
      section: 'Management'
    },
    { 
      href: '/admin/institutions', 
      label: 'Institutions', 
      icon: Building2,
      section: 'Management',
      roles: ['SUPER_ADMIN'],
    },
    { 
      href: '/admin/programmes', 
      label: 'Programmes', 
      icon: GraduationCap,
      section: 'Management'
    },
    { 
      href: '/admin/users', 
      label: 'Users', 
      icon: Users,
      section: 'Management'
    },
    { 
      href: '/admin/change-requests', 
      label: 'Change Requests', 
      icon: ClipboardList,
      section: 'Management'
    },
    { 
      href: '/admin/analytics', 
      label: 'Analytics', 
      icon: Compass,
      section: 'Management'
    },
    { 
      href: '/admin/organizations', 
      label: 'Organizations', 
      icon: Building2,
      section: 'Management',
      roles: ['SUPER_ADMIN'],
    },
    {
      href: '/admin/monitoring',
      label: 'Login & Monitoring',
      icon: ShieldCheck,
      section: 'System',
      roles: ['SUPER_ADMIN'],
    },
    {
      href: '/admin/monitoring',
      label: 'User Monitoring',
      icon: ShieldCheck,
      section: 'System',
      roles: ['ADMIN'],
    },
    {
      href: '/admin/system-health',
      label: 'System Health',
      icon: Activity,
      section: 'System'
    },
    { 
      href: '/admin/settings', 
      label: 'Settings', 
      icon: Settings,
      section: 'System'
    },
  ];

  // Student Navigation Items
  const studentNavItems: NavItem[] = [
    { 
      href: '/student', 
      label: 'Dashboard', 
      icon: LayoutDashboard,
      section: 'Overview'
    },
    { 
      href: '/student/announcements', 
      label: 'Announcements', 
      icon: Megaphone,
      section: 'Communication'
    },
    { 
      href: '/student/courses', 
      label: 'My Courses', 
      icon: GraduationCap,
      section: 'Learning'
    },
    { 
      href: '/student/find-tutor', 
      label: 'Find Tutors', 
      icon: Users,
      section: 'Learning'
    },
    { 
      href: '/apply-as-tutor', 
      label: 'Apply as Tutor', 
      icon: GraduationCap,
      section: 'Learning'
    },
    {
      href: '/student/lessons',
      label: 'Lessons',
      icon: Video,
      section: 'Learning'
    },
    {
      href: '/assistant',
      label: 'AI Assistant',
      icon: GraduationCap,
      section: 'Learning'
    },
    { 
      href: '/student/videos', 
      label: 'Videos', 
      icon: Video,
      section: 'Content'
    },
    { 
      href: '/student/lecture-slides', 
      label: 'Lecture Slides', 
      icon: Presentation,
      section: 'Content'
    },
    { 
      href: '/student/past-papers', 
      label: 'Past Papers', 
      icon: FileText,
      section: 'Content'
    },
    { 
      href: '/student/assessments', 
      label: 'Assessments', 
      icon: FileCheck,
      section: 'Assessments'
    },
    { 
      href: '/student/assignments', 
      label: 'Assignments', 
      icon: ClipboardList,
      section: 'Assessments'
    },
    { 
      href: '/student/quizzes', 
      label: 'Quizzes', 
      icon: FileQuestion,
      section: 'Assessments'
    },
    { 
      href: '/student/tests', 
      label: 'Tests', 
      icon: FileText,
      section: 'Assessments'
    },
    { 
      href: '/student/results', 
      label: 'Results', 
      icon: Award,
      section: 'Assessments'
    },
    { 
      href: '/student/books', 
      label: 'Books', 
      icon: BookOpen,
      section: 'Learning'
    },
    { 
      href: '/explore', 
      label: 'Explore Universities', 
      icon: Compass,
      section: 'Discovery'
    },
    { 
      href: '/download', 
      label: 'Download App', 
      icon: Download,
      section: 'General'
    },
    { 
      href: '/student/settings', 
      label: 'Settings', 
      icon: Settings,
      section: 'System'
    },
  ];

  // Lecturer Navigation Items
  const lecturerNavItems: NavItem[] = [
    { 
      href: '/lecturer', 
      label: 'Dashboard', 
      icon: LayoutDashboard,
      section: 'Overview'
    },
    { 
      href: '/lecturer/courses', 
      label: 'Courses', 
      icon: BookOpen,
      section: 'Content'
    },
    { 
      href: '/lecturer/videos', 
      label: 'Videos', 
      icon: Video,
      section: 'Content'
    },
    { 
      href: '/lecturer/lecture-slides', 
      label: 'Lecture Slides', 
      icon: Presentation,
      section: 'Content'
    },
    { 
      href: '/lecturer/past-papers', 
      label: 'Past Papers', 
      icon: FileText,
      section: 'Content'
    },
    { 
      href: '/lecturer/quizzes', 
      label: 'Quizzes', 
      icon: FileQuestion,
      section: 'Assessments'
    },
    { 
      href: '/lecturer/tests', 
      label: 'Tests', 
      icon: FileText,
      section: 'Assessments'
    },
    { 
      href: '/lecturer/assignments', 
      label: 'Assignments', 
      icon: ClipboardList,
      section: 'Assessments'
    },
    { 
      href: '/lecturer/grades', 
      label: 'Student Grades', 
      icon: FileCheck,
      section: 'Students'
    },
    { 
      href: '/lecturer/enrollments', 
      label: 'Enrollments', 
      icon: Users,
      section: 'Students'
    },
    { 
      href: '/lecturer/announcements', 
      label: 'Announcements', 
      icon: Megaphone,
      section: 'Communication'
    },
    { 
      href: '/lecturer/settings', 
      label: 'Settings', 
      icon: Settings,
      section: 'Account'
    },
  ];

  // Tutor Navigation Items
  const tutorNavItems: NavItem[] = [
    { 
      href: '/tutor', 
      label: 'Dashboard', 
      icon: LayoutDashboard,
      section: 'Overview'
    },
    { 
      href: '/tutor/requests', 
      label: 'Tutor Requests', 
      icon: MessageSquare,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/specialties', 
      label: 'My Specialties', 
      icon: BookOpen,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/offerings', 
      label: 'My Offerings', 
      icon: GraduationCap,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/reviews', 
      label: 'Reviews', 
      icon: Star,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/courses', 
      label: 'Courses', 
      icon: BookOpen,
      section: 'Content'
    },
    { 
      href: '/tutor/announcements', 
      label: 'Announcements', 
      icon: Megaphone,
      section: 'Content'
    },
    { 
      href: '/tutor/videos', 
      label: 'Videos', 
      icon: Video,
      section: 'Content'
    },
    { 
      href: '/tutor/lecture-slides', 
      label: 'Lecture Slides', 
      icon: Presentation,
      section: 'Content'
    },
    { 
      href: '/tutor/past-papers', 
      label: 'Past Papers', 
      icon: FileText,
      section: 'Content'
    },
    { 
      href: '/tutor/assignments', 
      label: 'Assignments', 
      icon: ClipboardList,
      section: 'Assessments'
    },
    { 
      href: '/tutor/quizzes', 
      label: 'Quizzes', 
      icon: FileQuestion,
      section: 'Assessments'
    },
    { 
      href: '/tutor/tests', 
      label: 'Tests', 
      icon: FileText,
      section: 'Assessments'
    },
    { 
      href: '/apply-as-tutor/status', 
      label: 'Application Status', 
      icon: FileText,
      section: 'Account'
    },
    { 
      href: '/tutor/settings', 
      label: 'Settings', 
      icon: Settings,
      section: 'Account'
    },
  ];

  let navItems: NavItem[];
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
    navItems = adminNavItems;
  } else if (role === 'LECTURER') {
    navItems = lecturerNavItems;
  } else if (role === 'TUTOR') {
    navItems = tutorNavItems;
  } else {
    navItems = studentNavItems;
  }

  // AI Assistant (/assistant) is available to every role in the shared shell.
  if (!navItems.some((item) => item.href === '/assistant')) {
    const assistantItem: NavItem = {
      href: '/assistant',
      label: 'AI Assistant',
      icon: GraduationCap,
      section: 'Learning',
    };
    navItems = [navItems[0], assistantItem, ...navItems.slice(1)].filter(
      (item): item is NavItem => Boolean(item),
    );
  }

  // Profile (/profile) is available to every role in the shared shell,
  // placed just before Settings so the header title reads "Profile".
  if (!navItems.some((item) => item.href === '/profile')) {
    const settingsIndex = navItems.findIndex((item) => item.label === 'Settings');
    const profileItem: NavItem = {
      href: '/profile',
      label: 'Profile',
      icon: UserRound,
      section: settingsIndex >= 0 ? navItems[settingsIndex].section : 'System',
    };
    navItems =
      settingsIndex >= 0
        ? [...navItems.slice(0, settingsIndex), profileItem, ...navItems.slice(settingsIndex)]
        : [...navItems, profileItem];
  }

  // University admins see their institution name as a badge on User Monitoring.
  if (role === 'ADMIN') {
    const monitoringItem = navItems.find(
      (item) => item.href === '/admin/monitoring' && item.roles?.includes('ADMIN'),
    );
    if (monitoringItem && institutionName) {
      monitoringItem.badge = institutionName;
    }
  }

  // Filter nav items by role requirements (e.g., SUPER_ADMIN only)
  // Items without `roles` are visible to all roles within that nav set.
  // Items with `roles: ['SUPER_ADMIN']` are hidden from ADMIN.
  navItems = navItems.filter((item) => !item.roles || item.roles.includes(role));

  // Group navigation items by section
  const groupedNavItems = navItems.reduce((acc, item) => {
    const section = item.section || 'General';
    if (!acc[section]) {
      acc[section] = [];
    }
    acc[section].push(item);
    return acc;
  }, {} as Record<string, typeof navItems>);

  const userName = user?.fullName || user?.firstName || 'User';

  const handleClearSearch = () => {
    setLocalSearch('');
    setSearchResults([]);
    if (onSearchChange) {
      onSearchChange('');
    }
    setIsSearchFocused(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localSearch) {
      window.location.href = `/${role.toLowerCase()}?search=${encodeURIComponent(localSearch)}`;
    }
  };

  // Filter results by type
  const announcementResults = searchResults.filter((r: any) => r.type === 'announcement');
  const videoResults = searchResults.filter((r: any) => r.type === 'video');
  const pastPaperResults = searchResults.filter((r: any) => r.type === 'past_paper');
  const courseResults = searchResults.filter((r: any) => r.type === 'course');
  const lectureSlideResults = searchResults.filter((r: any) => r.type === 'lecture_slide');
  const quizResults = searchResults.filter((r: any) => r.type === 'quiz');
  const testResults = searchResults.filter((r: any) => r.type === 'test');
  const assignmentResults = searchResults.filter((r: any) => r.type === 'assignment');
  const totalResults = searchResults.length;

  return (
    <div className="flex min-h-[100dvh] w-full overflow-x-clip bg-slate-50/70 dark:bg-slate-950">
      {/* Offline Detection Banner */}
      <OfflineDetector />

      <DashboardSidebar
        groupedNavItems={groupedNavItems}
        role={role}
        pathname={pathname}
        collapsed={isCollapsed}
        isAssistantPage={isAssistantPage}
        onToggleCollapsed={() => setIsCollapsed((collapsed) => !collapsed)}
        userName={userName}
      />

      <div className="flex min-w-0 flex-1 flex-col">

      {/* In-flow sticky header stays within the content column on desktop. */}
      <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex h-full min-w-0 w-full items-center justify-between gap-3">
        {/* Left Section - Logo & Hamburger (mobile only) */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={() => {
              setIsSearchFocused(false);
              setIsMobileMenuOpen((open) => !open);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 lg:hidden dark:hover:bg-slate-900"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-dashboard-navigation"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Logo className="shrink-0 lg:hidden" />
          <div className="hidden h-6 w-px bg-slate-200 lg:block dark:bg-slate-800" />
          <h1 className="hidden max-w-[200px] truncate text-base font-semibold text-slate-800 lg:block dark:text-slate-100">
            {navItems.find(item => item.href === pathname || (item.href.includes('#') && pathname === item.href.split('#')[0]))?.label || 'Dashboard'}
          </h1>
        </div>

        {/* Center Section - Search (hidden on mobile) */}
        <div className="relative mx-3 hidden min-w-0 max-w-xl flex-1 items-center justify-center md:flex lg:mx-6 lg:max-w-2xl" ref={searchRef}>
          {/* YouTube-style pill: borderless SearchInput inside a crisp rounded
              left segment, with the search submit button attached seamlessly on the right. */}
          <form onSubmit={handleSearchSubmit} className="flex h-10 w-full items-stretch">
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-l-full border border-slate-300 bg-white pr-2 pl-4 transition focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/25 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:border-blue-500">
              <SearchInput
                hideLeadingIcon
                placeholder="Search..."
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  if (onSearchChange) {
                    onSearchChange(e.target.value);
                  }
                }}
                onFocus={() => setIsSearchFocused(true)}
                onClear={handleClearSearch}
                aria-label="Search"
                className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 shadow-none hover:border-transparent focus-within:border-transparent focus-within:ring-0 dark:border-0 dark:bg-transparent dark:hover:border-transparent dark:focus-within:border-transparent"
              />
            </div>
            <button
              type="submit"
              className="flex h-10 w-14 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-slate-300 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Search Results Dropdown */}
          {isSearchFocused && localSearch.length >= 2 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-2xl max-h-[70vh] overflow-y-auto overscroll-contain z-50">
              {totalResults === 0 ? (
                <div className="p-6 text-center">
                  <div className="text-4xl mb-2">🔍</div>
                  <p className="text-muted-foreground text-sm font-medium">No results found</p>
                </div>
              ) : (
                <div>
                  {/* ANNOUNCEMENTS */}
                  {announcementResults.length > 0 && (
                    <div className="p-3">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Announcements ({announcementResults.length})
                      </div>
                      {announcementResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href || `/${role.toLowerCase()}/announcements`}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                              <Megaphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* VIDEOS */}
                  {videoResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Videos ({videoResults.length})
                      </div>
                      {videoResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href || `/${role.toLowerCase()}/videos`}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-red-50 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                              <Video className="w-4 h-4 text-red-600 dark:text-red-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* PAST PAPERS */}
                  {pastPaperResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Past Papers ({pastPaperResults.length})
                      </div>
                      {pastPaperResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-orange-50 dark:bg-orange-900/30 rounded-lg flex items-center justify-center">
                              <FileText className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* COURSES */}
                  {courseResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Courses ({courseResults.length})
                      </div>
                      {courseResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                              <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* LECTURE SLIDES */}
                  {lectureSlideResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Lecture Slides ({lectureSlideResults.length})
                      </div>
                      {lectureSlideResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-purple-50 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                              <Presentation className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* QUIZZES */}
                  {quizResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Quizzes ({quizResults.length})
                      </div>
                      {quizResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-green-50 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                              <FileQuestion className="w-4 h-4 text-green-600 dark:text-green-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* TESTS */}
                  {testResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Tests ({testResults.length})
                      </div>
                      {testResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                              <FileCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* ASSIGNMENTS */}
                  {assignmentResults.length > 0 && (
                    <div className="p-3 border-t border-border">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">
                        Assignments ({assignmentResults.length})
                      </div>
                      {assignmentResults.slice(0, 5).map((item: any) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex items-start space-x-3 px-3 py-2.5 hover:bg-card-hover rounded-lg transition"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setLocalSearch('');
                            setSearchResults([]);
                          }}
                        >
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="w-8 h-8 bg-pink-50 dark:bg-pink-900/30 rounded-lg flex items-center justify-center">
                              <ClipboardList className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{item.content}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* VIEW ALL */}
                  <div className="p-3 border-t border-border bg-muted rounded-b-xl">
                    <Link
                      href={`/${role.toLowerCase()}?search=${encodeURIComponent(localSearch)}`}
                      className="flex items-center justify-center space-x-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 py-1.5 transition"
                      onClick={() => setIsSearchFocused(false)}
                    >
                      <Search className="w-4 h-4" />
                      <span>View all {totalResults} results</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Section — Profile icon visible on mobile, full controls on desktop */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsSearchFocused(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Open search"
          >
            <Search className="h-5 w-5" />
          </button>
          <ThemeToggle className="flex h-10 w-10 items-center justify-center" />
          <NotificationBell role={role} />
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium leading-none text-slate-600 md:inline-flex dark:bg-slate-800 dark:text-slate-300">
            {roleLabel(role)}
          </span>
          <div className="flex h-9 w-9 items-center justify-center">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: 'h-8 w-8',
                },
                variables: {
                  colorPrimary: 'var(--primary)',
                  colorBackground: 'var(--card)',
                  colorForeground: 'var(--foreground)',
                },
              }}
            />
          </div>
          </div>
        </div>
      </header>

      {/* Mobile Search Overlay */}
      {isSearchFocused && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <div
            className="absolute inset-0 bg-black/30 dark:bg-black/60"
            onClick={() => {
              setIsSearchFocused(false);
              setLocalSearch('');
            }}
          />
          <div className="relative border-b border-slate-200 bg-white px-4 pt-3 pb-3 dark:border-slate-800 dark:bg-slate-950">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2"
            >
              <div className="flex h-10 min-w-0 flex-1 items-stretch">
                <div className="flex h-10 min-w-0 flex-1 items-center rounded-l-full border border-slate-300 bg-white pr-2 pl-4 transition focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/25 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:border-blue-500">
                  <SearchInput
                    hideLeadingIcon
                    placeholder="Search courses, videos, quizzes..."
                    value={localSearch}
                    onChange={(e) => {
                      setLocalSearch(e.target.value);
                      if (onSearchChange) {
                        onSearchChange(e.target.value);
                      }
                    }}
                    onClear={handleClearSearch}
                    autoFocus
                    aria-label="Search courses, videos, quizzes"
                    className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 shadow-none hover:border-transparent focus-within:border-transparent focus-within:ring-0 dark:border-0 dark:bg-transparent dark:hover:border-transparent dark:focus-within:border-transparent"
                  />
                </div>
                <button
                  type="submit"
                  className="flex h-10 w-12 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-slate-300 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  aria-label="Submit search"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsSearchFocused(false);
                  setLocalSearch('');
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close search"
              >
                <X className="h-5 w-5" />
              </button>
            </form>

            {/* Mobile Search Results */}
            {localSearch.length >= 2 && (
              <div className="mt-3 max-h-[60vh] overflow-y-auto overscroll-contain">
                {totalResults === 0 ? (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-2">🔍</div>
                    <p className="text-muted-foreground text-sm">
                      No results found
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {announcementResults.slice(0, 3).map((item: any) => (
                      <Link
                        key={item.id}
                        href={item.href || `/${role.toLowerCase()}/announcements`}
                        className="flex items-center gap-3 p-3 bg-muted rounded-xl"
                        onClick={() => {
                          setIsSearchFocused(false);
                          setLocalSearch('');
                        }}
                      >
                        <Megaphone className="w-5 h-5 text-blue-500 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.content}
                          </p>
                        </div>
                      </Link>
                    ))}
                    {videoResults.slice(0, 3).map((item: any) => (
                      <Link
                        key={item.id}
                        href={item.href || `/${role.toLowerCase()}/videos`}
                        className="flex items-center gap-3 p-3 bg-muted rounded-xl"
                        onClick={() => {
                          setIsSearchFocused(false);
                          setLocalSearch('');
                        }}
                      >
                        <Video className="w-5 h-5 text-red-500 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.title}
                          </p>
                        </div>
                      </Link>
                    ))}
                    {courseResults.slice(0, 3).map((item: any) => (
                      <Link
                        key={item.id}
                        href={item.href || `/${role.toLowerCase()}/courses`}
                        className="flex items-center gap-3 p-3 bg-muted rounded-xl"
                        onClick={() => {
                          setIsSearchFocused(false);
                          setLocalSearch('');
                        }}
                      >
                        <BookOpen className="w-5 h-5 text-green-500 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.title || item.code}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sticky Banner — only renders when a GLOBAL announcement exists */}
      {announcement && (
        <StickyBanner
          className={`top-16 z-20 ${getBannerVariantBg(announcement.variant)} border-b ${getBannerVariantBorder(announcement.variant)}`}
        >
          <div className="max-w-4xl w-full flex items-center justify-center gap-3 text-sm text-white">
            {announcement.title && (
              <span className="font-semibold">{announcement.title}</span>
            )}
            {announcement.message && (
              <span className="opacity-90">{announcement.message}</span>
            )}
            {announcement.ctaLabel && announcement.ctaUrl && (
              <a
                href={announcement.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium hover:opacity-100 opacity-80 transition-opacity whitespace-nowrap"
              >
                {announcement.ctaLabel}
              </a>
            )}
          </div>
        </StickyBanner>
      )}

      <main
        className={
          isAssistantPage
            ? 'dashboard-content min-h-[calc(100dvh-4rem)] min-w-0 flex-1 bg-slate-50/70 dark:bg-slate-950'
            : 'dashboard-content min-h-[calc(100dvh-4rem)] min-w-0 flex-1 bg-slate-50/70 px-4 py-6 sm:px-6 lg:pb-6 dark:bg-slate-950'
        }
        style={isAssistantPage ? undefined : { paddingBottom: 'calc(6.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <PostAuthTransition>{children}</PostAuthTransition>
      </main>
      </div>

      {/* Role-Specific Mobile Bottom Tab Bar */}
      {!isMobileMenuOpen && <MobileTabBar role={role} />}

      {/* Mobile Navigation Drawer Overlay */}
      {isMobileMenuOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
            aria-label="Close navigation menu"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <DashboardSidebar
            groupedNavItems={groupedNavItems}
            role={role}
            pathname={pathname}
            collapsed={false}
            mobile
            isAssistantPage={isAssistantPage}
            onClose={() => setIsMobileMenuOpen(false)}
            userName={userName}
          />
        </>
      )}
    </div>
  );
}

interface DashboardSidebarProps {
  groupedNavItems: Record<string, NavItem[]>;
  role: Role;
  pathname: string;
  collapsed: boolean;
  mobile?: boolean;
  /** Render the focused AI Assistant sidebar instead of dashboard sections/org switcher. */
  isAssistantPage?: boolean;
  userName: string;
  onToggleCollapsed?: () => void;
  onClose?: () => void;
}

function DashboardSidebar({
  groupedNavItems,
  role,
  pathname,
  collapsed,
  mobile = false,
  isAssistantPage = false,
  userName,
  onToggleCollapsed,
  onClose,
}: DashboardSidebarProps) {
  const expanded = mobile || !collapsed;

  return (
    <aside
      id={mobile ? 'mobile-dashboard-navigation' : undefined}
      aria-label={`${roleLabel(role)} navigation`}
      aria-modal={mobile ? true : undefined}
      role={mobile ? 'dialog' : undefined}
      className={mobile
        ? 'fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl lg:hidden dark:border-slate-800 dark:bg-slate-900'
        : `sticky top-0 hidden h-[100dvh] shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:flex dark:border-slate-800 dark:bg-slate-900 ${collapsed ? 'w-20' : 'w-64'}`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-slate-200 px-4 dark:border-slate-800 ${expanded ? 'justify-between' : 'justify-center'}`}>
        <Logo showText={expanded} />
        {mobile && (
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {!isAssistantPage && (
        <div className={`shrink-0 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800 ${expanded ? '' : 'text-center'}`}>
          {expanded && <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">Role</p>}
          <span className="inline-flex max-w-full items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            {roleLabel(role)}
          </span>
        </div>
      )}

      {!isAssistantPage && role !== 'SUPER_ADMIN' && (expanded ? (
        <div className="shrink-0 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Organization</p>
          <div className="min-w-0 overflow-hidden">
            <OrganizationSwitcher
              hidePersonal={true}
              createOrganizationUrl=""
              appearance={{
                elements: {
                  OrganizationSwitcherTrigger: 'w-full min-w-0',
                  OrganizationSwitcherOrganizationIcon: 'h-6 w-6 shrink-0',
                  organizationPreviewText: 'min-w-0 truncate',
                  organizationPreviewMainIdentifier: 'truncate',
                  'organizationSwitcherPopoverActionButton__createOrganization': { display: 'none' },
                  'organizationSwitcherPopoverActionButton__createOrganization__iconBox': { display: 'none' },
                },
              }}
            />
          </div>
        </div>
      ) : (
        <div
          className="flex shrink-0 justify-center border-b border-slate-200 py-2.5 dark:border-slate-800"
          title="Organization"
        >
          <Building2 className="h-5 w-5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        </div>
      ))}

      {isAssistantPage ? (
        <AssistantSidebarContent
          collapsed={collapsed && !mobile}
          onNavigate={mobile ? onClose : undefined}
          userRole={role}
        />
      ) : (
        <nav className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4" aria-label="Dashboard sections">
          {Object.entries(groupedNavItems).map(([section, items]) => (
            <div key={section}>
              {expanded && (
                <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {section}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.href ||
                    (item.href.includes('#') && pathname === item.href.split('#')[0]);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={mobile ? onClose : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      title={expanded ? undefined : item.label}
                      className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        expanded ? '' : 'justify-center px-2'
                      } ${isActive
                        ? 'bg-blue-50 font-semibold text-blue-600 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-300' : ''}`} aria-hidden="true" />
                      {expanded && <span className="min-w-0 truncate">{item.label}</span>}
                      {expanded && item.badge && (
                        <span className="ml-auto max-w-28 truncate rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-950/60 dark:text-blue-300" title={item.badge}>
                          {item.badge}
                        </span>
                      )}
                      {!expanded && (
                        <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      )}

      <div
        className="shrink-0 border-t border-slate-200 px-3 py-2 dark:border-slate-800"
        style={mobile ? { paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' } : undefined}
      >
        {expanded ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: 'h-7 w-7',
                  },
                  variables: {
                    colorPrimary: 'var(--primary)',
                    colorBackground: 'var(--card)',
                    colorForeground: 'var(--foreground)',
                  },
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold leading-tight text-slate-800 dark:text-slate-100">
                {userName}
              </p>
              <p className="truncate text-[10px] font-medium uppercase tracking-wider leading-tight text-slate-500 dark:text-slate-400">
                {roleLabel(role)}
              </p>
            </div>
            {!mobile && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: 'h-7 w-7',
                  },
                  variables: {
                    colorPrimary: 'var(--primary)',
                    colorBackground: 'var(--card)',
                    colorForeground: 'var(--foreground)',
                  },
                }}
              />
            </div>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

// Banner variant styling helpers for StickyBanner
function getBannerVariantBg(variant: string): string {
  switch (variant) {
    case 'SUCCESS': return 'bg-green-600';
    case 'WARNING': return 'bg-amber-600';
    case 'DANGER': return 'bg-red-600';
    case 'PROMO': return 'bg-purple-600';
    default: return 'bg-blue-600';
  }
}

function getBannerVariantBorder(variant: string): string {
  switch (variant) {
    case 'SUCCESS': return 'border-green-500';
    case 'WARNING': return 'border-amber-500';
    case 'DANGER': return 'border-red-500';
    case 'PROMO': return 'border-purple-500';
    default: return 'border-blue-500';
  }
}