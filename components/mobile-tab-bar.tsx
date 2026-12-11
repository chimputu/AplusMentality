'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Home, PlayCircle, GraduationCap, Search, User } from 'lucide-react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { motion, useReducedMotion } from 'motion/react';

const tabs = [
  { href: '/student', label: 'Home', icon: Home },
  { href: '/student/videos', label: 'Videos', icon: PlayCircle },
  { href: '/student/courses', label: 'Course', icon: GraduationCap },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/student/profile', label: 'Profile', icon: User },
];

export default function MobileTabBar() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const isActive = (href: string) => {
    if (href === '/student') {
      return pathname === '/student' || pathname === '/student/';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-4 left-4 right-4 z-[60] md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <LiquidGlass
        variant="adaptive"
        radius={999}
        bevelDepth={10}
        scale={24}
        aberration={2}
        className="shadow-xl"
      >
        <div
          className="flex items-center justify-around"
          style={{ height: 'max(3.5rem, calc(3.5rem + env(safe-area-inset-bottom, 0px)))' }}
        >
          {tabs.map((tab) => {
            const active = isActive(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 w-full h-full min-h-[48px] min-w-[48px] transition-colors ${
                  active
                    ? 'text-slate-950 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : 'liquid-glass-tab'}
                    className="absolute inset-1 bg-blue-600/15 dark:bg-white/15 rounded-full"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 500, damping: 35 }
                    }
                  />
                )}
                <span className="relative z-10">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="relative z-10 text-xs">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </LiquidGlass>
    </nav>
  );
}
