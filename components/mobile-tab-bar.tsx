'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  Briefcase,
  FileCheck,
  FileQuestion,
  GraduationCap,
  Home,
  MessageSquare,
  PlayCircle,
  Search,
  Settings,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { motion, useReducedMotion } from 'motion/react';
import type { Role } from '@/generated/prisma/client';

interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ROLE_TABS: Record<string, TabItem[]> = {
  STUDENT: [
    { href: '/student', label: 'Home', icon: Home },
    { href: '/student/videos', label: 'Videos', icon: PlayCircle },
    { href: '/student/courses', label: 'Courses', icon: GraduationCap },
    { href: '/search', label: 'Search', icon: Search },
    { href: '/student/settings', label: 'Profile', icon: User },
  ],
  TUTOR: [
    { href: '/tutor', label: 'Home', icon: Home },
    { href: '/tutor/courses', label: 'Courses', icon: GraduationCap },
    { href: '/tutor/requests', label: 'Requests', icon: MessageSquare },
    { href: '/tutor/offerings', label: 'Offerings', icon: Briefcase },
    { href: '/tutor/settings', label: 'Settings', icon: Settings },
  ],
  LECTURER: [
    { href: '/lecturer', label: 'Home', icon: Home },
    { href: '/lecturer/courses', label: 'Courses', icon: GraduationCap },
    { href: '/lecturer/quizzes', label: 'Quizzes', icon: FileQuestion },
    { href: '/lecturer/grades', label: 'Grades', icon: Award },
    { href: '/lecturer/settings', label: 'Settings', icon: Settings },
  ],
  ADMIN: [
    { href: '/admin', label: 'Home', icon: Home },
    { href: '/admin/courses', label: 'Courses', icon: GraduationCap },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/assessments', label: 'Exams', icon: FileCheck },
    { href: '/admin/settings', label: 'Settings', icon: Settings },
  ],
  SUPER_ADMIN: [
    { href: '/admin', label: 'Home', icon: Home },
    { href: '/admin/institutions', label: 'Unis', icon: Building2 },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/admin/system-health', label: 'Health', icon: Activity },
  ],
};

const ROOT_DASHBOARD_PATHS = new Set(['/student', '/tutor', '/lecturer', '/admin']);

export default function MobileTabBar({ role = 'STUDENT' }: { role?: Role | string }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const tabs = ROLE_TABS[role] ?? ROLE_TABS.STUDENT;

  const isActive = (href: string) => {
    if (ROOT_DASHBOARD_PATHS.has(href)) {
      return pathname === href || pathname === `${href}/`;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Mobile navigation"
      data-role-nav={role}
      className="fixed left-3 right-3 z-[60] lg:hidden"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <LiquidGlass
        variant="adaptive"
        disableRefraction
        radius={999}
        bevelDepth={10}
        scale={20}
        aberration={1}
        className="mx-auto max-w-md shadow-xl"
      >
        <div className="flex h-14 items-center justify-around px-1">
          {tabs.map((tab) => {
            const active = isActive(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full w-full min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'font-semibold text-slate-950 dark:text-white'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : `liquid-glass-tab-${role}`}
                    className="absolute inset-1 rounded-full bg-blue-600/15 dark:bg-white/15"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 500, damping: 35 }
                    }
                  />
                )}
                <span className="relative z-10">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="relative z-10 truncate max-w-[64px] text-[11px] leading-tight">
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </LiquidGlass>
    </nav>
  );
}
