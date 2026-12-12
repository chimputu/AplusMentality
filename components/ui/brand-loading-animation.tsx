"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * A+ Mentality post-auth brand splash (~2.6s, GPU-only transforms/opacity).
 *
 * Stage 1 (0–0.65s):  "A", "+", "Mentality" spring in from different corners.
 * Stage 2 (0.65–1.75s): the assembled mark orbits gently while a light-blue
 *                       halo arc sweeps around it. With `loopCircling` this
 *                       stage loops until the component unmounts (used by
 *                       loading.tsx while Server Components stream).
 * Stage 3 (1.75–2.35s): a glossy light-blue balloon inflates, then pops with
 *                       a shockwave ring + radial particle burst.
 * Stage 4 (~2.35s):   `onComplete` fires; the parent <AnimatePresence> exit
 *                       (opacity/scale on this root) reveals the dashboard.
 *
 * Reduced-motion users get a simple 0.3s fade. All timers are cleared on
 * unmount and `onComplete` is guarded to fire at most once.
 */

type Phase = "enter" | "circle" | "balloon" | "pop";

export interface BrandLoadingAnimationProps {
  /** Fired once at the end of Stage 3 (non-looping mode only). */
  onComplete?: () => void;
  /** Keep the rounding/circling stage looping until unmount (loading.tsx). */
  loopCircling?: boolean;
  className?: string;
}

const SPRING = { type: "spring" as const, stiffness: 130, damping: 15 };

const ORBIT_X = [0, 8, 10, 8, 0, -8, -10, -8, 0];
const ORBIT_Y = [0, -6, -1, 6, 10, 6, -1, -6, 0];

const PARTICLE_COLORS = ["#3B82F6", "#60A5FA", "#94A3B8"] as const;
const PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const distance = 62 + (i % 3) * 12;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
    size: 5 + (i % 3),
  };
});

function BalloonSvg() {
  return (
    <svg viewBox="0 0 80 112" className="h-24 w-16 sm:h-28 sm:w-20" aria-hidden="true">
      <defs>
        <linearGradient id="aplus-balloon-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
      </defs>
      {/* String */}
      <path
        d="M40 82 C 34 92, 46 98, 40 110"
        fill="none"
        stroke="#94A3B8"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Balloon body */}
      <path
        d="M40 4 C 58 4, 70 18, 70 36 C 70 56, 54 70, 40 76 C 26 70, 10 56, 10 36 C 10 18, 22 4, 40 4 Z"
        fill="url(#aplus-balloon-gradient)"
      />
      {/* Knot */}
      <polygon points="36,76 44,76 40,84" fill="#3B82F6" />
      {/* Glossy highlight */}
      <ellipse cx="28" cy="25" rx="6.5" ry="11" fill="#FFFFFF" opacity="0.55" transform="rotate(-18 28 25)" />
    </svg>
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

    later(650, () => setPhase("circle"));
    if (!loopCircling) {
      later(1750, () => setPhase("balloon"));
      later(2210, () => setPhase("pop"));
      later(2400, complete);
    }
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion, loopCircling, onComplete]);

  const circling = phase === "circle" || phase === "balloon" || phase === "pop";

  if (reduceMotion) {
    return (
      <motion.div
        role="status"
        aria-label="Loading A+ Mentality"
        exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.3, ease: "easeOut" } }}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-50 dark:bg-slate-950",
          className,
        )}
      >
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50"
        >
          A<span className="text-blue-500">+</span> Mentality
        </motion.span>
      </motion.div>
    );
  }

  return (
    <motion.div
      role="status"
      aria-label="Loading A+ Mentality"
      exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-50 dark:bg-slate-950",
        className,
      )}
    >
      <span className="sr-only">Loading A+ Mentality</span>

      {/* Center stage: halo ring + orbiting brand mark + balloon + burst */}
      <div className="relative flex items-center justify-center" aria-hidden="true">
        {/* Halo ring sweeping around the wordmark during Stage 2 */}
        <motion.svg
          viewBox="0 0 288 112"
          initial={{ x: "-50%", y: "-50%", rotate: 0, opacity: 0 }}
          animate={{
            x: "-50%",
            y: "-50%",
            rotate: circling ? 360 : 0,
            opacity: phase === "circle" ? 0.9 : 0,
          }}
          transition={
            circling
              ? { duration: loopCircling ? 2.4 : 1.1, ease: "linear", repeat: loopCircling ? Infinity : 0 }
              : { duration: 0.3 }
          }
          className="pointer-events-none absolute left-1/2 top-1/2 h-28 w-72 text-blue-400 sm:h-32 sm:w-80"
        >
          <motion.ellipse
            cx="144"
            cy="56"
            rx="132"
            ry="48"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: phase === "circle" ? [0.12, 0.72, 0.92] : 0.92 }}
            transition={
              phase === "circle"
                ? { duration: loopCircling ? 2.4 : 1.1, ease: "easeInOut", repeat: loopCircling ? Infinity : 0 }
                : { duration: 0.3 }
            }
          />
        </motion.svg>

        {/* Brand mark: gentle circular orbit during Stage 2, settles at 0,0 */}
        <motion.div
          animate={circling ? { x: ORBIT_X, y: ORBIT_Y } : { x: 0, y: 0 }}
          transition={
            circling
              ? {
                  duration: loopCircling ? 1.8 : 1.1,
                  ease: "easeInOut",
                  repeat: loopCircling ? Infinity : 0,
                }
              : { duration: 0.3 }
          }
          className="relative z-10 flex items-baseline text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50"
        >
          <motion.span
            initial={{ x: -140, y: -90, opacity: 0, rotate: -12 }}
            animate={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            transition={{ ...SPRING }}
          >
            A
          </motion.span>
          <motion.span
            initial={{ x: 90, y: -120, opacity: 0, scale: 0.4 }}
            animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            transition={{ ...SPRING, delay: 0.07 }}
            className="text-blue-500"
          >
            +
          </motion.span>
          <motion.span
            initial={{ x: 160, y: 90, opacity: 0 }}
            animate={{ x: 0, y: 0, opacity: 1 }}
            transition={{ ...SPRING, delay: 0.14 }}
            className="ml-[0.18em]"
          >
            Mentality
          </motion.span>
        </motion.div>

        {/* Stage 3: balloon inflates, then pops */}
        {(phase === "balloon" || phase === "pop") && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <motion.div
              initial={{ scale: 0, y: 30, opacity: 0 }}
              animate={
                phase === "pop"
                  ? { scale: 1.45, y: -16, opacity: 0 }
                  : { scale: [0, 1.15, 1, 1.28], y: [30, -8, -14, -10], opacity: [0, 1, 1, 1] }
              }
              transition={
                phase === "pop"
                  ? { duration: 0.12, ease: "easeOut" }
                  : { duration: 0.46, times: [0, 0.45, 0.7, 1], ease: "easeOut" }
              }
            >
              <BalloonSvg />
            </motion.div>
          </div>
        )}

        {/* Pop burst: shockwave ring + radial particles */}
        {phase === "pop" && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-20">
            <motion.div
              initial={{ x: "-50%", y: "-50%", scale: 0.6, opacity: 0.7 }}
              animate={{ x: "-50%", y: "-50%", scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="absolute left-1/2 top-1/2 h-24 w-24 rounded-full border-2 border-blue-400"
            />
            {PARTICLES.map((particle, index) => (
              <motion.span
                key={index}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: particle.x, y: particle.y, opacity: 0, scale: 0.4 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                style={{ backgroundColor: particle.color, width: particle.size, height: particle.size }}
                className="absolute left-1/2 top-1/2 rounded-full"
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default BrandLoadingAnimation;
