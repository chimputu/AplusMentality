'use client';

interface UniversityPill {
  name: string;
  initials: string;
  accentClass: string;
}

const ZAMBIAN_UNIVERSITIES: ReadonlyArray<UniversityPill> = [
  { name: 'University of Zambia', initials: 'UZ', accentClass: 'bg-blue-700 text-white' },
  { name: 'Copperbelt University', initials: 'CB', accentClass: 'bg-indigo-700 text-white' },
  { name: 'Mulungushi University', initials: 'MU', accentClass: 'bg-sky-700 text-white' },
  { name: 'Kwame Nkrumah University', initials: 'KN', accentClass: 'bg-slate-800 text-white' },
  { name: 'Chalimbana University', initials: 'CU', accentClass: 'bg-emerald-700 text-white' },
  { name: 'Cavendish University Zambia', initials: 'CZ', accentClass: 'bg-cyan-700 text-white' },
  { name: 'Mukuba University', initials: 'MK', accentClass: 'bg-violet-700 text-white' },
];

function UniversityMonogram({
  initials,
  accentClass,
}: {
  initials: string;
  accentClass: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tracking-tight shadow-xs ${accentClass}`}
    >
      {initials}
    </span>
  );
}

function PillItem({ uni }: { uni: UniversityPill }) {
  return (
    <li className="shrink-0">
      <div
        tabIndex={0}
        className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-border bg-card pl-2 pr-4 py-1.5 text-sm font-semibold text-foreground shadow-xs transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <UniversityMonogram initials={uni.initials} accentClass={uni.accentClass} />
        <span>{uni.name}</span>
      </div>
    </li>
  );
}

export function UniversityMarqueeStrip() {
  return (
    <section
      aria-labelledby="universities-strip-heading"
      className="bg-background py-8 sm:py-10 border-b border-border"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mb-5 text-center">
        <h2
          id="universities-strip-heading"
          className="text-sm sm:text-base font-semibold tracking-tight text-foreground"
        >
          Built for students at Zambian universities
        </h2>
      </div>

      {/* Marquee container: pauses on hover & focus; becomes a still scrollable row under reduced motion */}
      <div className="uni-strip-viewport relative mx-auto max-w-full overflow-hidden">
        {/* Soft fade masks */}
        <div
          aria-hidden="true"
          className="uni-strip-fade pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-20 bg-gradient-to-r from-background to-transparent"
        />
        <div
          aria-hidden="true"
          className="uni-strip-fade pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 bg-gradient-to-l from-background to-transparent"
        />

        <div className="uni-strip-track flex w-max items-center gap-4 px-2">
          {/* Primary list (exposed to screen readers once) */}
          <ul
            aria-label="Zambian universities"
            className="flex items-center gap-4"
          >
            {ZAMBIAN_UNIVERSITIES.map((uni) => (
              <PillItem key={uni.name} uni={uni} />
            ))}
          </ul>

          {/* Visual duplicate for seamless left-to-right loop (hidden from screen readers & tab order) */}
          <ul
            aria-hidden="true"
            className="uni-strip-duplicate flex items-center gap-4"
          >
            {ZAMBIAN_UNIVERSITIES.map((uni) => (
              <li key={`dup-${uni.name}`} className="shrink-0">
                <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-border bg-card pl-2 pr-4 py-1.5 text-sm font-semibold text-foreground shadow-xs">
                  <UniversityMonogram initials={uni.initials} accentClass={uni.accentClass} />
                  <span>{uni.name}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <style>{`
        @keyframes uni-scroll-ltr {
          0% {
            transform: translate3d(-50%, 0, 0);
          }
          100% {
            transform: translate3d(0%, 0, 0);
          }
        }
        .uni-strip-track {
          animation: uni-scroll-ltr 32s linear infinite;
          will-change: transform;
        }
        .uni-strip-viewport:hover .uni-strip-track,
        .uni-strip-viewport:focus-within .uni-strip-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .uni-strip-viewport {
            overflow-x: auto;
          }
          .uni-strip-fade {
            display: none;
          }
          .uni-strip-track {
            animation: none;
            transform: none;
            margin-inline: auto;
            padding-inline: 1rem;
            padding-bottom: 0.25rem;
          }
          .uni-strip-duplicate {
            display: none;
          }
        }
      `}</style>
    </section>
  );
}
