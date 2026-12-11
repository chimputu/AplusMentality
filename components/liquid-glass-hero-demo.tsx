"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Menu,
  X,
} from "lucide-react";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Logo } from "@/components/Logo";

const NAV_LINKS = [
  { label: "Pricing", href: "/pricing" },
  { label: "Documentation", href: "/docs" },
  { label: "Universities", href: "/universities" },
];

const GLASS_SHADOW =
  "shadow-[0_10px_40px_rgb(0_0_0/0.22),inset_0_1px_0_rgb(255_255_255/0.35)]";

export default function LiquidGlassHeroDemo() {
  const reduceMotion = useReducedMotion();
  const interaction = reduceMotion
    ? {}
    : { whileHover: { scale: 1.02 }, whileTap: { scale: 0.98 } };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <section className="relative isolate flex min-h-[38rem] sm:min-h-[42rem] w-full flex-col overflow-hidden bg-[#070b14] px-4 text-white">
      {/* Graduation photo backdrop under the dark gradient + subtle grid mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Image
          src="/photos/graduation.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,rgba(37,99,235,0.32),rgba(15,23,42,0.85)_60%,#070b14_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070b14]/70 via-[#070b14]/55 to-[#070b14]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,#000_40%,transparent_100%)]" />
      </div>

      {/* ---- Liquid Glass Navbar ---- */}
      <LiquidGlass
        variant="dark"
        tint={0.58}
        scale={28}
        bevelDepth={10}
        className={`mx-auto mt-4 w-full max-w-4xl ${GLASS_SHADOW}`}
        contentClassName="flex items-center justify-between py-2 pr-2 pl-4 sm:pl-5"
      >
        {/* Logo */}
        <Logo variant="dark" />

        {/* Center links — hidden on mobile */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-white/95 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="inline-flex min-h-[44px] items-center hover:text-white underline-offset-4 hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right-side actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/download"
            className="hidden min-h-[44px] items-center px-3 text-sm font-medium text-white/95 hover:text-white md:inline-flex"
          >
            Download
          </Link>
          <Link
            href="/sign-in"
            className="hidden min-h-[44px] items-center px-3 text-sm font-medium text-white/95 hover:text-white sm:inline-flex"
          >
            Sign in
          </Link>
          <div className="hidden sm:block">
            <ThemeToggle className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white hover:bg-white/15 hover:text-white" />
          </div>
          <motion.a
            {...interaction}
            href="/sign-up"
            className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950"
          >
            Get Started
          </motion.a>

          {/* Hamburger — visible on mobile only (>= 44x44px touch target) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="ml-0.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white hover:bg-white/10 lg:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="size-5" />
            ) : (
              <Menu className="size-5" />
            )}
          </button>
        </div>
      </LiquidGlass>

      {/* Mobile dropdown menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="mx-auto mt-2 w-full max-w-4xl lg:hidden"
          >
            <LiquidGlass
              variant="dark"
              radius={24}
              tint={0.76}
              scale={20}
              bevelDepth={8}
              className={GLASS_SHADOW}
              contentClassName="flex flex-col gap-1 p-4 text-sm font-medium text-white"
            >
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-white/95 hover:bg-white/15 hover:text-white"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
              <div className="my-1 border-t border-white/15" />
              <Link
                href="/download"
                className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-white/95 hover:bg-white/15 hover:text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                Download
              </Link>
              <Link
                href="/sign-in"
                className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-white/95 hover:bg-white/15 hover:text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                Sign in
              </Link>
              <div className="flex min-h-[44px] items-center rounded-lg px-2">
                <ThemeToggle className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white hover:bg-white/15 hover:text-white" />
              </div>
              <Link
                href="/sign-up"
                className="mt-1 flex min-h-[44px] items-center justify-center rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-950"
                onClick={() => setMobileMenuOpen(false)}
              >
                Get Started
              </Link>
            </LiquidGlass>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Hero Content ---- */}
      <div className="mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center py-16 sm:py-20 text-center">
        <Link href="/universities" className="rounded-full">
          <LiquidGlass
            variant="dark"
            tint={0.58}
            scale={20}
            bevelDepth={8}
            aberration={2}
            className={GLASS_SHADOW}
            contentClassName="flex min-h-[38px] items-center gap-2 px-4 py-1.5 text-xs sm:text-sm"
          >
            <span className="font-medium text-blue-200">University Learning Platform</span>
            <ArrowRight className="size-3.5 text-blue-200" />
          </LiquidGlass>
        </Link>

        {/* Main headline */}
        <h1 className="mt-6 text-3xl sm:text-5xl font-semibold tracking-tight text-balance md:text-6xl lg:text-7xl">
          Your Goal. Our Tools. Your A+ Result.
        </h1>

        {/* Subheadline */}
        <p className="mt-5 max-w-xl text-base sm:text-lg text-pretty text-slate-300">
          Access curated past papers, structured assessments, and verified tutors
          built for university courses and programmes.
        </p>

        {/* CTA buttons */}
        <div className="mt-9 flex w-full sm:w-auto flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 px-2 sm:px-0">
          <motion.a {...interaction} href="#features" className="rounded-full">
            <LiquidGlass
              variant="dark"
              tint={0.62}
              className={GLASS_SHADOW}
              contentClassName="flex min-h-[48px] items-center justify-center gap-2 px-7 py-3 font-semibold text-white"
            >
              Explore Features
              <ArrowRight className="size-4" />
            </LiquidGlass>
          </motion.a>
          <motion.a
            {...interaction}
            href="/sign-up"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-white px-7 py-3 font-semibold text-slate-950 shadow-lg"
          >
            Join for Free
          </motion.a>
        </div>
      </div>
    </section>
  );
}
