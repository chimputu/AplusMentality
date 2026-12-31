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
  ShieldCheck,
  UserRound,
  LayoutGrid,
  BarChart3,
  UploadCloud,
  ClipboardCheck,
  FileEdit,
  CheckSquare,
  GitPullRequest,
  Flag,
  Lock,
  UserCircle,
  UserCheck,
  ChevronDown,
  Newspaper,
  Calendar,
  Layers,
} from 'lucide-react';
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import NotificationBell from './NotificationBell';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import MobileTabBar from './mobile-tab-bar';
import { SearchInput } from '@/components/ui/search-input';
import { PostAuthTransition } from '@/components/auth/post-auth-transition';
import { RoleFreshnessSync } from '@/components/auth/role-freshness-sync';
import { AssistantSidebarContent } from '@/components/assistant/assistant-sidebar-content';
import { OfflineDetector } from './offline-detector';
import { Logo } from '@/components/Logo';
import { StickyBanner } from '@/components/ui/sticky-banner';
import { FestiveHolidayBanner } from '@/components/festive-holiday-banner';
import type { Role } from '@/generated/prisma/client';

/**
 * True after hydration, false during SSR/first paint. Clerk components
 * (UserButton, OrganizationSwitcher) render different markup on server
 * vs client, which fails hydration — gate them behind this so the
 * placeholder hydrates cleanly and the real component swaps in.
 */
function useClerkMounted(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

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
  institutionId?: string | null;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  announcement?: AnnouncementData | null;
  institutionName?: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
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

// Hierarchical sidebar model: flat per-role route lists above are regrouped
// into collapsible sections. Parent entries with their own page use
// split-click (label navigates, chevron toggles); groups have no page.
interface NavLeaf {
  href: string;
  label: string;
  icon: NavItem['icon'];
  badge?: string;
}

type NavEntry =
  | { kind: 'link'; item: NavLeaf }
  | {
      kind: 'parent';
      id: string;
      label: string;
      icon: NavItem['icon'];
      href?: string;
      defaultOpen?: boolean;
      children: NavLeaf[];
    }
  | {
      kind: 'group';
      id: string;
      label: string;
      icon: NavItem['icon'];
      children: NavLeaf[];
    };

interface NavSectionDef {
  title: string;
  entries: NavEntry[];
}

function buildNavSections(items: NavItem[]): NavSectionDef[] {
  const claimed = new Set<string>();
  const byHref = (href: string) => items.find((i) => i.href === href);
  const leaf = (item: NavItem | undefined, icon?: NavItem['icon']): NavLeaf | null => {
    if (!item) return null;
    claimed.add(item.href);
    return { href: item.href, label: item.label, icon: icon ?? item.icon, badge: item.badge };
  };
  const leaves = (
    list: Array<NavItem | undefined>,
    icons?: Record<string, NavItem['icon']>,
  ): NavLeaf[] =>
    list
      .map((item) => (item ? leaf(item, item ? icons?.[item.href] : undefined) : null))
      .filter((l): l is NavLeaf => Boolean(l));

  const sections: NavSectionDef[] = [];

  // OVERVIEW
  const overview: NavEntry[] = [];
  const dashboard = items[0];
  if (dashboard) overview.push({ kind: 'link', item: leaf(dashboard, LayoutGrid)! });
  const analytics = leaf(byHref('/admin/analytics'), BarChart3);
  if (analytics) overview.push({ kind: 'link', item: analytics });
  if (overview.length) sections.push({ title: 'OVERVIEW', entries: overview });

  // AI COMPANION
  const assistant = leaf(byHref('/assistant'));
  if (assistant) sections.push({ title: 'AI COMPANION', entries: [{ kind: 'link', item: assistant }] });

  // LEARNING & CONTENT — Courses split-click parent (label keeps the role's
  // existing label, e.g. "My Courses" for students).
  const coursesItem =
    byHref('/admin/courses') ?? byHref('/student/courses') ?? byHref('/lecturer/courses') ?? byHref('/tutor/courses');
  const learningChildren = leaves(
    [
      byHref('/admin/uploads'),
      items.find((i) => /\/videos$/.test(i.href)),
      items.find((i) => /\/lecture-slides$/.test(i.href)),
      items.find((i) => /\/past-papers$/.test(i.href)),
      byHref('/student/lessons'),
      byHref('/student/books'),
    ],
    {
      '/admin/uploads': UploadCloud,
    },
  );
  const learningEntries: NavEntry[] = [];
  const findTutors = leaf(byHref('/student/find-tutor'));
  if (findTutors) learningEntries.push({ kind: 'link', item: findTutors });
  const studentSessions = leaf(byHref('/student/sessions'));
  if (studentSessions) learningEntries.push({ kind: 'link', item: studentSessions });
  const applyTutor = leaf(byHref('/apply-as-tutor'));
  if (applyTutor) learningEntries.push({ kind: 'link', item: applyTutor });
  if (coursesItem) {
    claimed.add(coursesItem.href);
    learningEntries.push({
      kind: 'parent',
      id: 'courses',
      label: coursesItem.label,
      icon: BookOpen,
      href: coursesItem.href,
      defaultOpen: true,
      children: learningChildren,
    });
  } else {
    learningChildren.forEach((l) => learningEntries.push({ kind: 'link', item: l }));
  }
  const explore = leaf(byHref('/explore'));
  if (explore) learningEntries.push({ kind: 'link', item: explore });
  if (learningEntries.length) sections.push({ title: 'LEARNING & CONTENT', entries: learningEntries });

  // ASSESSMENTS — split-click parent when the role has an assessments index.
  const assessmentsItem = byHref('/admin/assessments') ?? byHref('/student/assessments');
  const assessmentChildren = leaves(
    [
      byHref('/admin/questions'),
      items.find((i) => /\/assignments$/.test(i.href)),
      items.find((i) => /\/quizzes$/.test(i.href)),
      items.find((i) => /\/tests$/.test(i.href)),
      byHref('/admin/submissions'),
    ],
    {},
  );
  // Spec icons for assessment children (override by href suffix).
  const assessmentIconBySuffix: Record<string, NavItem['icon']> = {
    '/questions': HelpCircle,
    '/assignments': FileEdit,
    '/quizzes': FileQuestion,
    '/tests': CheckSquare,
    '/submissions': FileCheck,
  };
  for (const child of assessmentChildren) {
    const suffix = Object.keys(assessmentIconBySuffix).find((s) => child.href.endsWith(s));
    if (suffix) child.icon = assessmentIconBySuffix[suffix];
  }
  if (assessmentsItem) {
    claimed.add(assessmentsItem.href);
    sections.push({
      title: 'ASSESSMENTS',
      entries: [
        {
          kind: 'parent',
          id: 'assessments',
          label: assessmentsItem.label,
          icon: ClipboardCheck,
          href: assessmentsItem.href,
          defaultOpen: false,
          children: assessmentChildren,
        },
      ],
    });
  } else if (assessmentChildren.length) {
    sections.push({
      title: 'ASSESSMENTS',
      entries: [
        {
          kind: 'group',
          id: 'assessments',
          label: 'Assessments',
          icon: ClipboardCheck,
          children: assessmentChildren,
        },
      ],
    });
  }

  // MANAGEMENT — collapsible subgroups (admin), tutor desk (tutor), lecturer records.
  const managementEntries: NavEntry[] = [];
  const academicLeaves = leaves([byHref('/admin/organizations'), byHref('/admin/institutions'), byHref('/admin/programmes')]);
  if (academicLeaves.length) {
    managementEntries.push({ kind: 'group', id: 'mgmt-academic', label: 'Academic & Units', icon: Building2, children: academicLeaves });
  }
  const peopleLeaves = leaves(
    [
      byHref('/admin/users'),
      byHref('/admin/lecturers'),
      byHref('/admin/tutors'),
      byHref('/lecturer/enrollments'),
      byHref('/lecturer/grades'),
    ],
    {},
  );
  for (const child of peopleLeaves) {
    if (child.href.endsWith('/lecturers')) child.icon = GraduationCap;
    if (child.href.endsWith('/tutors')) child.icon = Users;
  }
  if (peopleLeaves.length) {
    managementEntries.push({ kind: 'group', id: 'mgmt-people', label: 'People & Roles', icon: Users, children: peopleLeaves });
  }
  const tutorDeskLeaves = leaves([
    byHref('/admin/tutor-applications'),
    byHref('/admin/tutor-requests'),
    byHref('/admin/course-teaching'),
    byHref('/admin/enrollments'),
    byHref('/tutor/requests'),
    byHref('/tutor/teaching'),
    byHref('/tutor/sessions'),
    byHref('/tutor/specialties'),
    byHref('/tutor/offerings'),
    byHref('/tutor/reviews'),
    byHref('/apply-as-tutor/status'),
  ]);
  if (tutorDeskLeaves.length) {
    managementEntries.push({ kind: 'group', id: 'mgmt-tutor-desk', label: 'Tutor Desk', icon: UserCheck, children: tutorDeskLeaves });
  }
  const changeRequests = leaf(byHref('/admin/change-requests'), GitPullRequest);
  if (changeRequests) managementEntries.push({ kind: 'link', item: changeRequests });
  if (managementEntries.length) sections.push({ title: 'MANAGEMENT', entries: managementEntries });

  // COMMUNICATION
  const commEntries: NavEntry[] = [];
  const announcements = leaf(items.find((i) => /\/announcements$/.test(i.href)));
  if (announcements) commEntries.push({ kind: 'link', item: announcements });
  const banners = leaf(byHref('/admin/banners'), Flag);
  if (banners) commEntries.push({ kind: 'link', item: banners });
  // The public Blog lives outside the app (public navbar/footer only) — it is
  // intentionally not linked from the in-app sidebar. Admins still manage
  // posts from inside via Manage Blog below.
  if (banners) {
    commEntries.push({
      kind: 'link',
      item: { href: '/admin/blog', label: 'Manage Blog', icon: Newspaper },
    });
  }
  if (commEntries.length) sections.push({ title: 'COMMUNICATION', entries: commEntries });

  // SYSTEM — operations subgroup + profile/settings.
  const systemEntries: NavEntry[] = [];
  const opsLeaves = leaves(
    [byHref('/admin/system-health'), items.find((i) => i.href === '/admin/monitoring')],
    {},
  );
  for (const child of opsLeaves) {
    if (child.href.endsWith('/system-health')) child.icon = Activity;
    if (child.href.endsWith('/monitoring')) child.icon = Lock;
  }
  if (opsLeaves.length) {
    systemEntries.push({ kind: 'group', id: 'sys-ops', label: 'System Operations', icon: ShieldCheck, children: opsLeaves });
  }
  const profile = leaf(byHref('/profile'), UserCircle);
  if (profile) systemEntries.push({ kind: 'link', item: profile });
  const settings = leaf(items.find((i) => i.label === 'Settings'), Settings);
  if (settings) systemEntries.push({ kind: 'link', item: settings });
  if (systemEntries.length) sections.push({ title: 'SYSTEM', entries: systemEntries });

  // Fallback: preserve any route not claimed above under its original section.
  const unclaimed = items.filter((i) => !claimed.has(i.href));
  if (unclaimed.length) {
    const bySection = new Map<string, NavLeaf[]>();
    for (const item of unclaimed) {
      const key = item.section || 'General';
      bySection.set(key, [...(bySection.get(key) ?? []), leaf(item)!]);
    }
    for (const [title, entryLeaves] of bySection) {
      const existing = sections.find((s) => s.title.toLowerCase() === title.toLowerCase());
      if (existing) {
        existing.entries.push(...entryLeaves.map((item) => ({ kind: 'link' as const, item })));
      } else {
        sections.push({ title: title.toUpperCase(), entries: entryLeaves.map((item) => ({ kind: 'link' as const, item })) });
      }
    }
  }

  return sections;
}

export default function DashboardLayout({
  children,
  role,
  institutionId,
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
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    type: string;
    title?: string;
    subtitle?: string;
    name?: string;
    code?: string;
    category?: string;
    href: string;
    url?: string;
    description?: string;
    content?: string;
    courseId?: string;
    courseCode?: string;
    courseTitle?: string;
    course?: { code?: string; title?: string };
    [key: string]: unknown;
  }>>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const clerkMounted = useClerkMounted();

  useEffect(() => {
    const t = setTimeout(() => setIsMobileMenuOpen(false), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus management for the mobile drawer (interim until the Phase 2c
    // Sheet migration): move focus into the drawer on open, trap Tab
    // inside it, and return focus to the menu button on close.
    const drawer = document.getElementById('mobile-dashboard-navigation');
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      drawer
        ? Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector)).filter(
            (el) => el.getClientRects().length > 0,
          )
        : [];
    const initialFocus = getFocusable()[0];
    initialFocus?.focus();

    // Track whether focus has been inside the drawer: by cleanup time the
    // drawer DOM may already be removed (activeElement falls back to
    // <body>), so checking contains() then is unreliable.
    let focusWasInside = Boolean(initialFocus && drawer?.contains(document.activeElement));
    const trackFocus = () => {
      focusWasInside = Boolean(drawer?.contains(document.activeElement));
    };
    drawer?.addEventListener('focusin', trackFocus);

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !drawer) return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setIsMobileMenuOpen(false);
    };
    const desktopQuery = window.matchMedia('(min-width: 1024px)');

    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('keydown', trapTab);
    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('keydown', trapTab);
      desktopQuery.removeEventListener('change', closeOnDesktop);
      drawer?.removeEventListener('focusin', trackFocus);
      // Focus return: only if focus was inside the drawer (avoids stealing
      // focus from a deliberate click elsewhere).
      if (focusWasInside) {
        menuButtonRef.current?.focus();
      }
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const t = setTimeout(() => setLocalSearch(searchQuery), 0);
    return () => clearTimeout(t);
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
      queueMicrotask(() => setSearchResults([]));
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
      href: '/student/sessions', 
      label: 'My Sessions', 
      icon: Calendar,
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
      href: '/student/flashcards', 
      label: 'Flashcards', 
      icon: Layers,
      section: 'Learning'
    },
    { 
      href: '/explore', 
      label: 'Explore Universities', 
      icon: Compass,
      section: 'Discovery'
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
      href: '/admin/course-teaching', 
      label: 'Teaching Requests', 
      icon: BookOpen,
      section: 'Management'
    },
    { 
      href: '/admin/enrollments', 
      label: 'Enrollments & Retakes', 
      icon: Users,
      section: 'Management'
    },
    { 
      href: '/tutor/teaching', 
      label: 'Teach a Course', 
      icon: BookOpen,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/requests', 
      label: 'Tutor Requests', 
      icon: MessageSquare,
      section: 'Tutoring'
    },
    { 
      href: '/tutor/sessions', 
      label: 'Sessions', 
      icon: Calendar,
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

  // Regroup the flat per-role route list into the hierarchical sidebar model.
  const navSections = buildNavSections(navItems);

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
  const announcementResults = searchResults.filter((r) => r.type === 'announcement');
  const videoResults = searchResults.filter((r) => r.type === 'video');
  const pastPaperResults = searchResults.filter((r) => r.type === 'past_paper');
  const courseResults = searchResults.filter((r) => r.type === 'course');
  const lectureSlideResults = searchResults.filter((r) => r.type === 'lecture_slide');
  const quizResults = searchResults.filter((r) => r.type === 'quiz');
  const testResults = searchResults.filter((r) => r.type === 'test');
  const assignmentResults = searchResults.filter((r) => r.type === 'assignment');
  const totalResults = searchResults.length;

  return (
    <div className="flex min-h-dvh w-full overflow-x-clip bg-background">
      {/* Offline Detection Banner */}
      <OfflineDetector />

      {/* Reload Clerk metadata on mount; refresh this layout if an admin
          changed our role since it was server-rendered (no sign-out needed). */}
      <RoleFreshnessSync role={role} institutionId={institutionId} />

      <DashboardSidebar
        navSections={navSections}
        role={role}
        pathname={pathname}
        collapsed={isCollapsed}
        isAssistantPage={isAssistantPage}
        onToggleCollapsed={() => setIsCollapsed((collapsed) => !collapsed)}
        userName={userName}
        institutionName={institutionName}
      />

      <div className="flex min-w-0 flex-1 flex-col">

      {/* In-flow sticky header stays within the content column on desktop. */}
      <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between border-b border-border bg-card px-2.5 sm:px-6">
          <div className="flex h-full min-w-0 w-full items-center justify-between gap-2 sm:gap-3">
        {/* Left Section - Logo & Hamburger (mobile only) */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            ref={menuButtonRef}
            onClick={() => {
              setIsSearchFocused(false);
              setIsMobileMenuOpen((open) => !open);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-muted sm:h-11 sm:w-11 lg:hidden"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-dashboard-navigation"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Logo className="min-w-0 lg:hidden" />
          <div className="hidden h-6 w-px bg-border lg:block" />
          <h1 className="hidden max-w-[200px] truncate text-base font-semibold text-foreground lg:block">
            {navItems.find(item => item.href === pathname || (item.href.includes('#') && pathname === item.href.split('#')[0]))?.label || 'Dashboard'}
          </h1>
        </div>

        {/* Center Section - Search (hidden on mobile) */}
        <div className="relative mx-3 hidden min-w-0 max-w-xl flex-1 items-center justify-center md:flex lg:mx-6 lg:max-w-prose" ref={searchRef}>
          {/* YouTube-style pill: borderless SearchInput inside a crisp rounded
              left segment, with the search submit button attached seamlessly on the right. */}
          <form onSubmit={handleSearchSubmit} className="flex h-10 w-full items-stretch">
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-l-full border border-control-border bg-input pr-2 pl-4 transition focus-within:border-primary focus-within:ring-1 focus-within:ring-ring/25">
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
              className="flex h-10 w-14 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-control-border bg-muted text-muted-foreground transition hover:bg-accent hover:text-foreground active:bg-accent"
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
                      {announcementResults.slice(0, 5).map((item) => (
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
                            <div className="w-8 h-8 bg-primary-light dark:bg-info-bg rounded-lg flex items-center justify-center">
                              <Megaphone className="w-4 h-4 text-primary dark:text-primary" />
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
                      {videoResults.slice(0, 5).map((item) => (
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
                            <div className="w-8 h-8 bg-red-50 dark:bg-destructive/10 rounded-lg flex items-center justify-center">
                              <Video className="w-4 h-4 text-destructive" />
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
                      {pastPaperResults.slice(0, 5).map((item) => (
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
                      {courseResults.slice(0, 5).map((item) => (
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
                            <div className="w-8 h-8 bg-primary-light dark:bg-info-bg rounded-lg flex items-center justify-center">
                              <BookOpen className="w-4 h-4 text-primary dark:text-primary" />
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
                      {lectureSlideResults.slice(0, 5).map((item) => (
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
                      {quizResults.slice(0, 5).map((item) => (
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
                            <div className="w-8 h-8 bg-green-50 dark:bg-success-bg rounded-lg flex items-center justify-center">
                              <FileQuestion className="w-4 h-4 text-success" />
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
                      {testResults.slice(0, 5).map((item) => (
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
                      {assignmentResults.slice(0, 5).map((item) => (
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
                      className="flex items-center justify-center space-x-2 text-sm font-medium text-primary dark:text-primary hover:text-primary dark:hover:text-blue-300 py-1.5 transition"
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
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsSearchFocused(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground sm:h-11 sm:w-11 md:hidden"
            aria-label="Open search"
          >
            <Search className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
          </button>
          <ThemeToggle className="flex h-9 w-9 items-center justify-center sm:h-11 sm:w-11" />
          <Link
            href="/assistant"
            aria-label="Open AI Assistant"
            title="AI Assistant"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-indigo-950/50 sm:h-10 sm:w-10 ${
              isAssistantPage ? 'bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:ring-indigo-800' : ''
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[19px] w-[19px] sm:h-5 sm:w-5"
              aria-hidden="true"
              fill="none"
            >
              <defs>
                <linearGradient id="aplus-ai-sparkle-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="55%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#8B5CF6" />
                </linearGradient>
              </defs>
              <path
                d="M12 2.5C12.55 7.45 14.55 10.45 19.5 11.5C14.55 12.55 12.55 15.55 12 20.5C11.45 15.55 9.45 12.55 4.5 11.5C9.45 10.45 11.45 7.45 12 2.5Z"
                fill="url(#aplus-ai-sparkle-grad)"
              />
              <path
                d="M18.8 3.2C19.05 4.8 19.7 5.45 21.3 5.7C19.7 5.95 19.05 6.6 18.8 8.2C18.55 6.6 17.9 5.95 16.3 5.7C17.9 5.45 18.55 4.8 18.8 3.2Z"
                fill="url(#aplus-ai-sparkle-grad)"
              />
            </svg>
          </Link>
          <NotificationBell role={role} />
          <span className="hidden rounded-full bg-muted px-2.5 py-1 text-xs font-medium leading-none text-muted-foreground md:inline-flex">
            {roleLabel(role)}
          </span>
          <div className="flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9">
            {clerkMounted ? (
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
            ) : (
              <div aria-hidden="true" className="h-8 w-8 rounded-full bg-muted" />
            )}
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
          <div className="relative border-b border-border bg-card px-4 pt-3 pb-3">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2"
            >
              <div className="flex h-10 min-w-0 flex-1 items-stretch">
                <div className="flex h-10 min-w-0 flex-1 items-center rounded-l-full border border-control-border bg-input pr-2 pl-4 transition focus-within:border-primary focus-within:ring-1 focus-within:ring-ring/25">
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
                  className="flex h-10 w-12 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-control-border bg-muted text-muted-foreground transition hover:bg-accent hover:text-foreground active:bg-accent"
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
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
                    {announcementResults.slice(0, 3).map((item) => (
                      <Link
                        key={item.id}
                        href={item.href || `/${role.toLowerCase()}/announcements`}
                        className="flex items-center gap-3 p-3 bg-muted rounded-xl"
                        onClick={() => {
                          setIsSearchFocused(false);
                          setLocalSearch('');
                        }}
                      >
                        <Megaphone className="w-5 h-5 text-primary flex-shrink-0" />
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
                    {videoResults.slice(0, 3).map((item) => (
                      <Link
                        key={item.id}
                        href={item.href || `/${role.toLowerCase()}/videos`}
                        className="flex items-center gap-3 p-3 bg-muted rounded-xl"
                        onClick={() => {
                          setIsSearchFocused(false);
                          setLocalSearch('');
                        }}
                      >
                        <Video className="w-5 h-5 text-destructive flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.title}
                          </p>
                        </div>
                      </Link>
                    ))}
                    {courseResults.slice(0, 3).map((item) => (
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

      {/* Christmas & New Year Promotional Banner */}
      <FestiveHolidayBanner variant="dashboard" />

      {/* Sticky Banner — renders highest-priority active announcement in user scope */}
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
            ? 'dashboard-content min-h-[calc(100dvh-4rem)] min-w-0 flex-1 bg-background'
            : 'dashboard-content min-h-[calc(100dvh-4rem)] min-w-0 flex-1 bg-background px-4 py-6 sm:px-6 lg:pb-6'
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
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            aria-label="Close navigation menu"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <DashboardSidebar
            navSections={navSections}
            role={role}
            pathname={pathname}
            collapsed={false}
            mobile
            isAssistantPage={isAssistantPage}
            onClose={() => setIsMobileMenuOpen(false)}
            userName={userName}
            institutionName={institutionName}
          />
        </>
      )}
    </div>
  );
}

interface DashboardSidebarProps {
  navSections: NavSectionDef[];
  role: Role;
  pathname: string;
  collapsed: boolean;
  mobile?: boolean;
  /** Render the focused AI Assistant sidebar instead of dashboard sections/org switcher. */
  isAssistantPage?: boolean;
  userName: string;
  institutionName?: string | null;
  onToggleCollapsed?: () => void;
  onClose?: () => void;
}

function DashboardSidebar({
  navSections,
  role,
  pathname,
  collapsed,
  mobile = false,
  isAssistantPage = false,
  userName,
  institutionName,
  onToggleCollapsed,
  onClose,
}: DashboardSidebarProps) {
  const expanded = mobile || !collapsed;

  const isLeafActive = (href: string) =>
    pathname === href || (href.includes('#') && pathname === href.split('#')[0]);

  // Collapsible parent/group open state: user toggles win; otherwise the
  // entry default applies (Courses open, assessments/groups closed), except
  // a parent containing the active route, which is always auto-expanded.
  const [groupToggles, setGroupToggles] = useState<Record<string, boolean>>({});
  const clerkMounted = useClerkMounted();
  const isEntryOpen = (entry: Extract<NavEntry, { kind: 'parent' } | { kind: 'group' }>) => {
    const userToggle = groupToggles[entry.id];
    if (userToggle !== undefined) return userToggle;
    if (entry.children.some((c) => isLeafActive(c.href))) return true;
    return 'defaultOpen' in entry && entry.defaultOpen === true;
  };
  const toggleGroup = (entry: Extract<NavEntry, { kind: 'parent' } | { kind: 'group' }>) =>
    setGroupToggles((prev) => ({ ...prev, [entry.id]: !isEntryOpen(entry) }));

  return (
    <aside
      id={mobile ? 'mobile-dashboard-navigation' : undefined}
      aria-label={`${roleLabel(role)} navigation`}
      aria-modal={mobile ? true : undefined}
      role={mobile ? 'dialog' : undefined}
      className={mobile
        ? 'fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-xl lg:hidden'
        : `sticky top-0 hidden h-[100dvh] shrink-0 flex-col border-r border-border bg-card transition-all duration-200 lg:flex ${collapsed ? 'w-16' : 'w-64'}`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-border px-4 ${expanded ? 'justify-between' : 'justify-center'}`}>
        <Logo showText={expanded} />
        {mobile && (
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted"
            aria-label="Close navigation menu"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {!isAssistantPage && role !== 'SUPER_ADMIN' && (role === 'STUDENT' ? (
        institutionName ? (
          expanded ? (
            <div className="shrink-0 border-b border-border px-2.5 py-2">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">University</p>
              <div className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5">
                <Building2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} aria-hidden="true" />
                <span className="truncate text-[13px] font-medium leading-5 text-foreground">{institutionName}</span>
              </div>
            </div>
          ) : (
            <div
              className="flex shrink-0 justify-center border-b border-border py-2"
              title={institutionName}
            >
              <Building2 className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
            </div>
          )
        ) : null
      ) : expanded ? (
        <div className="shrink-0 border-b border-border px-2.5 py-2">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">Organization</p>
          <div className="min-w-0 overflow-hidden">
            {clerkMounted ? (
              <OrganizationSwitcher
                hidePersonal={true}
                createOrganizationUrl=""
                appearance={{
                  elements: {
                    OrganizationSwitcherTrigger: 'w-full min-w-0',
                    OrganizationSwitcherOrganizationIcon: 'h-5 w-5 shrink-0',
                    organizationPreviewText: 'min-w-0 truncate text-[13px]',
                    organizationPreviewMainIdentifier: 'truncate text-[13px]',
                    'organizationSwitcherPopoverActionButton__createOrganization': { display: 'none' },
                    'organizationSwitcherPopoverActionButton__createOrganization__iconBox': { display: 'none' },
                  },
                }}
              />
            ) : (
              <div aria-hidden="true" className="h-7 w-full rounded-md bg-muted" />
            )}
          </div>
        </div>
      ) : (
        <div
          className="flex shrink-0 justify-center border-b border-border py-2"
          title="Organization"
        >
          <Building2 className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} aria-hidden="true" />
        </div>
      ))}

      {isAssistantPage ? (
        <AssistantSidebarContent
          collapsed={collapsed && !mobile}
          onNavigate={mobile ? onClose : undefined}
          userRole={role}
        />
      ) : (
        <nav className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-2.5 py-3" aria-label="Dashboard sections">
          {navSections.map((section) => (
            <div key={section.title}>
              {expanded && (
                <p className="mb-1 px-2.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">
                  {section.title}
                </p>
              )}
              <div className="space-y-0.5">
                {section.entries.map((entry) => {
                  const topLevelClass = (isActive: boolean) =>
                    `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] leading-5 transition-colors ${
                      isActive
                        ? 'bg-primary-light font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300'
                        : 'font-normal text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`;
                  const tooltip = (label: string) => (
                    <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 transition-opacity group-hover:opacity-100">
                      {label}
                    </span>
                  );
                  const nestedItems = (children: NavLeaf[]) => (
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l border-border pl-2.5">
                      {children.map((child) => {
                        const childActive = isLeafActive(child.href);
                        const ChildIcon = child.icon;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={mobile ? onClose : undefined}
                            aria-current={childActive ? 'page' : undefined}
                            className={`block rounded-md px-2 py-1 text-xs transition-colors ${
                              childActive
                                ? 'font-medium text-primary dark:text-blue-300'
                                : 'font-normal text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <ChildIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                              <span className="min-w-0 truncate">{child.label}</span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  );
                  const chevronButton = (
                      entry: Extract<NavEntry, { kind: 'parent' } | { kind: 'group' }>,
                      isOpen: boolean,
                    ) => (
                    <button
                      type="button"
                      onClick={() => toggleGroup(entry)}
                      aria-expanded={isOpen}
                      aria-label={`Toggle ${entry.label} submenu`}
                      className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                  );

                  if (!expanded) {
                    // Collapsed rail: icon-only links/buttons with hover tooltips.
                    if (entry.kind === 'link') {
                      const item = entry.item;
                      const isActive = isLeafActive(item.href);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={mobile ? onClose : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          aria-label={item.label}
                          title={item.label}
                          className={`group relative flex items-center justify-center rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                            isActive
                              ? 'bg-primary-light font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300'
                              : 'font-normal text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                          {tooltip(item.label)}
                        </Link>
                      );
                    }
                    const Icon = entry.icon;
                    const childActive = entry.children.some((c) => isLeafActive(c.href));
                    const collapsedClass = `group relative flex items-center justify-center rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                      childActive
                        ? 'bg-primary-light font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300'
                        : 'font-normal text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`;
                    return entry.kind === 'parent' && entry.href ? (
                      <Link
                        key={entry.id}
                        href={entry.href}
                        onClick={mobile ? onClose : undefined}
                        aria-current={childActive ? 'page' : undefined}
                        aria-label={entry.label}
                        title={entry.label}
                        className={collapsedClass}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        {tooltip(entry.label)}
                      </Link>
                    ) : (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={onToggleCollapsed}
                        aria-label={entry.label}
                        title={entry.label}
                        className={collapsedClass}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        {tooltip(entry.label)}
                      </button>
                    );
                  }

                  // Expanded rendering.
                  if (entry.kind === 'link') {
                    const item = entry.item;
                    const isActive = isLeafActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={mobile ? onClose : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        className={topLevelClass(isActive)}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary dark:text-blue-300' : ''}`} strokeWidth={1.6} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.badge && (
                          <span className="ml-auto max-w-28 truncate rounded-full bg-primary-light px-1.5 py-0.5 text-[10px] font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300" title={item.badge}>
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  }

                  const Icon = entry.icon;
                  const isOpen = isEntryOpen(entry);
                  const childActive = entry.children.some((c) => isLeafActive(c.href));

                  if (entry.kind === 'parent' && entry.href) {
                    const ownActive = isLeafActive(entry.href);
                    return (
                      <div key={entry.id}>
                        <div className="flex items-center">
                          <Link
                            href={entry.href}
                            onClick={mobile ? onClose : undefined}
                            aria-current={ownActive ? 'page' : undefined}
                            className={`${topLevelClass(ownActive || childActive)} min-w-0 flex-1`}
                          >
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate">{entry.label}</span>
                          </Link>
                          {entry.children.length > 0 && chevronButton(entry, isOpen)}
                        </div>
                        {isOpen && entry.children.length > 0 && nestedItems(entry.children)}
                      </div>
                    );
                  }

                  // Group (no own page): whole row toggles.
                  return (
                    <div key={entry.id}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(entry)}
                        aria-expanded={isOpen}
                        className={`${topLevelClass(childActive)} w-full`}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate text-left">{entry.label}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && entry.children.length > 0 && nestedItems(entry.children)}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      )}

      <div
        className="shrink-0 border-t border-border px-3 py-2.5"
        style={mobile ? { paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom, 0px))' } : undefined}
      >
        {expanded ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center">
                {clerkMounted ? (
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
                ) : (
                  <div aria-hidden="true" className="h-8 w-8 rounded-full bg-muted" />
                )}
              </div>
              <Link
                href="/profile"
                onClick={mobile ? onClose : undefined}
                className="min-w-0 flex-1 rounded-md"
                aria-label="View profile"
              >
                <p className="truncate text-[13px] font-medium leading-tight text-foreground">
                  {userName}
                </p>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider leading-tight text-muted-foreground/80">
                  {roleLabel(role)}
                </p>
              </Link>
            </div>
            {!mobile && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex h-8 w-8 items-center justify-center">
              {clerkMounted ? (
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
              ) : (
                <div aria-hidden="true" className="h-8 w-8 rounded-full bg-muted" />
              )}
            </div>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
    default: return 'bg-primary';
  }
}

function getBannerVariantBorder(variant: string): string {
  switch (variant) {
    case 'SUCCESS': return 'border-green-500';
    case 'WARNING': return 'border-amber-500';
    case 'DANGER': return 'border-red-500';
    case 'PROMO': return 'border-purple-500';
    default: return 'border-primary';
  }
}