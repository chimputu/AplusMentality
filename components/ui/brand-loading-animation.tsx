"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * A+ Mentality PWA launch & brand loading splash (~2.4s, GPU-only transforms/opacity).
 *
 * Layout:
 *   1. Rounded A+ app icon (`rounded-[26px]` / `sm:rounded-[30px]`) with gradient fill,
 *      soft elevation shadow, animated pulse rings, and subtle sheen sweep.
 *   2. "A+ Mentality" wordmark cleanly positioned below the icon.
 *   3. Indeterminate shimmer progress bar + animated loading dots underneath.
 *
 * Modes:
 *   - Default: plays entrance + loading pulse sequence, calls `onComplete` once at ~2.4s.
 *   - `loopCircling`: loops the loading animations until unmount (never calls `onComplete`).
 *   - Reduced motion: shows the static rounded icon + wordmark with a 0.3s fade.
 */

type Phase = "enter" | "loading" | "exit";

export interface BrandLoadingAnimationProps {
  /** Fired once when the splash finishes (non-looping mode only). */
  onComplete?: () => void;
  /** Keep the loading animations looping until unmount (loading.tsx mode). */
  loopCircling?: boolean;
  className?: string;
}

const SPRING = { type: "spring" as const, stiffness: 180, damping: 20 };

function AppIconBadge({ animateSheen = false }: { animateSheen?: boolean }) {
  return (
    <div
      className={cn(
        "relative flex h-24 w-24 items-center justify-center overflow-hidden sm:h-28 sm:w-28",
        "rounded-[26px] sm:rounded-[30px]",
        "bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700",
        "shadow-[0_20px_50px_-12px_rgba(37,99,235,0.45)]",
        "ring-1 ring-white/25 dark:ring-white/15",
      )}
      aria-hidden="true"
    >
      {/* Subtle top inner gloss */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />

      {/* Animated diagonal sheen sweep */}
      {animateSheen && (
        <motion.div
          initial={{ x: "-140%", opacity: 0 }}
          animate={{ x: "180%", opacity: [0, 0.55, 0] }}
          transition={{
            duration: 1.6,
            ease: "easeInOut",
            repeat: Infinity,
            repeatDelay: 0.9,
          }}
          className="pointer-events-none absolute inset-y-0 w-10 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
        />
      )}

      {/* Brand A+ mark */}
      <Image
        src="/icons/icon-192x192.png"
        alt=""
        width={112}
        height={112}
        priority
        unoptimized
        className="h-full w-full rounded-[26px] object-cover sm:rounded-[30px]"
      />
    </div>
  );
}

export function BrandLoadingAnimation({
  onComplete,
  loopCircling = false,
  className,
}: BrandLoadingAnimationProps) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("enter");
  const completedRef = useRef(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => {
      timers.push(setTimeout(fn, ms));
    };
    const complete = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete?.();
    };

    if (reduceMotion) {
      later(300, complete);
      return () => timers.forEach(clearTimeout);
    }

    later(350, () => setPhase("loading"));
    if (!loopCircling) {
      later(2150, () => setPhase("exit"));
      later(2400, complete);
    }
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion, loopCircling, onComplete]);

  if (reduceMotion) {
    return (
      <motion.div
        role="status"
        aria-label="Loading A+ Mentality"
        exit={{ opacity: 0, transition: { duration: 0.25, ease: "easeOut" } }}
        className={cn(
          "fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden bg-white dark:bg-slate-950",
          className,
        )}
      >
        <AppIconBadge />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex items-baseline text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50"
        >
          <span>A</span>
          <span className="text-primary">+</span>
          <span className="ml-[0.18em]">Mentality</span>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      role="status"
      aria-label="Loading A+ Mentality"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === "exit" ? 0 : 1 }}
      exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-white dark:bg-slate-950",
        className,
      )}
    >
      <span className="sr-only">Loading A+ Mentality</span>

      {/* Soft ambient background glow behind the icon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-blue-500/10 blur-3xl dark:bg-blue-500/15"
      />

      <div className="relative flex flex-col items-center" aria-hidden="true">
        {/* Icon stage with expanding pulse rings */}
        <div className="relative flex items-center justify-center">
          {/* Outer expanding pulse ring */}
          <motion.span
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: [0.95, 1.38], opacity: [0.42, 0] }}
            transition={{
              duration: 1.8,
              ease: "easeOut",
              repeat: Infinity,
              repeatDelay: 0.25,
            }}
            className="pointer-events-none absolute h-24 w-24 rounded-[28px] border-2 border-blue-500/50 sm:h-28 sm:w-28 sm:rounded-[32px]"
          />

          {/* Secondary staggered pulse ring */}
          <motion.span
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: [0.95, 1.56], opacity: [0.26, 0] }}
            transition={{
              duration: 1.8,
              ease: "easeOut",
              repeat: Infinity,
              delay: 0.55,
              repeatDelay: 0.25,
            }}
            className="pointer-events-none absolute h-24 w-24 rounded-[30px] border border-blue-400/40 sm:h-28 sm:w-28 sm:rounded-[34px]"
          />

          {/* Rounded A+ app icon with spring entrance + gentle float */}
          <motion.div
            initial={{ scale: 0.72, y: 14, opacity: 0 }}
            animate={
              phase === "loading" || phase === "exit"
                ? { scale: 1, y: [0, -5, 0], opacity: 1 }
                : { scale: 1, y: 0, opacity: 1 }
            }
            transition={
              phase === "loading" || phase === "exit"
                ? {
                    y: { duration: 2.2, ease: "easeInOut", repeat: Infinity },
                    scale: SPRING,
                    opacity: { duration: 0.25 },
                  }
                : { ...SPRING }
            }
          >
            <AppIconBadge animateSheen />
          </motion.div>
        </div>

        {/* Wordmark positioned cleanly below the icon */}
        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 0.14 }}
          className="mt-6 flex items-baseline text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50"
        >
          <span>A</span>
          <span className="text-primary">+</span>
          <span className="ml-[0.18em]">Mentality</span>
        </motion.div>

        {/* Subtle indeterminate shimmer progress bar */}
        <motion.div
          initial={{ opacity: 0, scaleX: 0.85 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.35, delay: 0.26, ease: "easeOut" }}
          className="relative mt-5 h-1.5 w-36 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
        >
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{
              duration: 1.25,
              ease: "easeInOut",
              repeat: Infinity,
            }}
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-blue-400 via-primary to-blue-500"
          />
        </motion.div>

        {/* Animated loading dots */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.35 }}
          className="mt-3.5 flex items-center gap-1.5"
        >
          {[0, 1, 2].map((dot) => (
            <motion.span
              key={dot}
              animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.35, 1, 0.35] }}
              transition={{
                duration: 1.1,
                ease: "easeInOut",
                repeat: Infinity,
                delay: dot * 0.16,
              }}
              className="h-1.5 w-1.5 rounded-full bg-primary"
            />
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

export default BrandLoadingAnimation;
