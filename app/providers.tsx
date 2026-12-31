'use client';
import { ThemeProvider } from 'next-themes';
import { MotionConfig } from 'motion/react';
import { PwaLaunchSplash } from '@/components/pwa/pwa-launch-splash';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem={true}
      disableTransitionOnChange={false}
    >
      {/* reducedMotion="user": every motion/react animation in the app
          (transform/layout springs included) honours the OS
          prefers-reduced-motion setting without per-component wiring. */}
      <MotionConfig reducedMotion="user">
        <PwaLaunchSplash />
        {children}
      </MotionConfig>
    </ThemeProvider>
  );
}