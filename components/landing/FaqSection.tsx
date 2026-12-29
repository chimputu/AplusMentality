'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    id: 'free-access',
    question: 'Is A+ Mentality free for students?',
    answer:
      'Yes. Course materials, slides, past papers, and open textbooks are free to access once you create an account. One-on-one tutoring is optional.',
  },
  {
    id: 'find-courses',
    question: 'How do I find courses for my programme?',
    answer:
      'Use the search bar at the top of the page or browse the Explore courses section by programme. After signing up, select your institution and programme to see your enrolled courses.',
  },
  {
    id: 'assessments',
    question: 'How do practice assessments and retakes work?',
    answer:
      'Assessments show clear instructions, a live timer when timed, and feedback after you submit. Where retakes are enabled, your previous attempts remain saved so you can track improvement.',
  },
  {
    id: 'tutoring',
    question: 'How can I become a tutor or get help from one?',
    answer:
      'Sign in with an account and submit the tutor application from your dashboard. Admins review applications before tutors are listed for courses.',
  },
  {
    id: 'mobile-money',
    question: 'Can I pay with mobile money?',
    answer:
      'Mobile money support is coming soon for Airtel, MTN and Zamtel. You do not need to pay to use free study materials.',
  },
] as const;

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section id="faq" className="bg-background py-14 sm:py-20 border-t border-border">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Frequently asked questions
          </h2>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground">
            Quick answers about studying, assessments, and tutoring on A+ Mentality.
          </p>
        </div>

        <div className="divide-y divide-border rounded-2xl border border-border bg-card overflow-hidden">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-button-${item.id}`;
            return (
              <div key={item.id}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-base font-semibold text-foreground hover:bg-muted/50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
