'use client';

interface UniversityPill {
  name: string;
  iconSrc: string;
  initials: string;
}

const ZAMBIAN_UNIVERSITIES: ReadonlyArray<UniversityPill> = [
  { name: 'University of Zambia', iconSrc: '/universities/unza.png', initials: 'UNZA' },
  { name: 'Copperbelt University', iconSrc: '/universities/cbu.png', initials: 'CBU' },
  { name: 'Mulungushi University', iconSrc: '/universities/mu.png', initials: 'MU' },
  { name: 'Kwame Nkrumah University', iconSrc: '/universities/knu.png', initials: 'KNU' },
  { name: 'Chalimbana University', iconSrc: '/universities/chau.png', initials: 'CHAU' },
  { name: 'Cavendish University Zambia', iconSrc: '/universities/cuz.svg', initials: 'CUZ' },
  { name: 'Mukuba University', iconSrc: '/universities/muk.png', initials: 'MUK' },
  { name: 'University of Lusaka', iconSrc: '/universities/unilus.png', initials: 'UNILUS' },
  { name: 'Palabana University', iconSrc: '/universities/palabana.png', initials: 'PU' },
];

function PillContent({ uni }: { uni: UniversityPill }) {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-border bg-card pl-2 pr-4 py-1.5 text-sm font-semibold text-foreground shadow-xs transition hover:border-primary/40">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={uni.iconSrc}
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5"
      />
      <span>{uni.name}</span>
    </div>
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
          <ul aria-label="Zambian universities" className="flex items-center gap-4">
            {ZAMBIAN_UNIVERSITIES.map((uni) => (
              <li key={uni.name} className="shrink-0">
                <div
                  tabIndex={0}
                  className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PillContent uni={uni} />
                </div>
              </li>
            ))}
          </ul>

          {/* Visual duplicate for seamless left-to-right loop (hidden from screen readers & tab order) */}
          <ul aria-hidden="true" className="uni-strip-duplicate flex items-center gap-4">
            {ZAMBIAN_UNIVERSITIES.map((uni) => (
              <li key={`dup-${uni.name}`} className="shrink-0">
                <PillContent uni={uni} />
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
