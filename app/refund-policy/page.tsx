import type { Metadata } from 'next';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'Plain-English cancellation, rescheduling, and refund policy for A+ Mentality tutoring.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/refund-policy`,
  },
};

const SECTIONS: LegalSection[] = [
  {
    id: 'free-materials',
    title: 'Free Study Materials',
    intro: 'Course materials, video lessons, lecture slides, past exam papers, and open textbooks on A+ Mentality are free to access (K0).',
    items: [
      'Because no fee is charged for free study resources, refunds do not apply to them.',
    ],
  },
  {
    id: 'current-payment-status',
    title: 'Tutoring Quotes & Upcoming Payments',
    items: [
      'A+ Mentality does not currently collect online payments on the website.',
      'Mobile money integration (Airtel Money, MTN MoMo, and Zamtel Kwacha) is coming soon.',
      'Any price displayed when submitting a tutoring request is stored as a confirmed quote so later workload changes do not alter your request.',
      'Each tutoring session lasts up to 2 hours, whether Online, Physical, or Hybrid.',
    ],
  },
  {
    id: 'cancellations-rescheduling',
    title: 'Cancellations & Rescheduling (Once Payments Launch)',
    intro: 'When paid bookings go live, the following protections will apply to every confirmed tutoring session:',
    items: [
      'Tutor cancellation or no-show: You will be offered your choice of a free reschedule or a 100% refund for the affected session.',
      'Student reschedule (24+ hours notice): You may reschedule to another agreed time at no extra cost.',
      'Student cancellation (24+ hours notice): Eligible for a full refund or credit toward another course or session.',
      'Late cancellation or missed session (less than 24 hours notice): May be partially non-refundable if the tutor reserved preparation time.',
    ],
  },
  {
    id: 'disputes-and-quality',
    title: 'Incomplete or Disputed Sessions',
    items: [
      'If a session ends early due to verified technical failures or tutor unavailability, we will reschedule the remaining time or review a partial/full refund.',
      'Disputes should be reported within 48 hours of the scheduled session end time so our team can review session logs fairly.',
    ],
  },
  {
    id: 'how-to-request',
    title: 'How to Request a Refund or Support',
    items: [
      'Email kafiswegchimputu@gmail.com or message +260 772 231 300 on WhatsApp with your full name, course code, session date, and reason for the request.',
      'We review every request within 3 business days and confirm the outcome in writing.',
      'Once online mobile money refunds launch, approved refunds will be returned to the original payment number within 5–7 business days (subject to mobile network processing times).',
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <LegalPageShell
      activePath="/refund-policy"
      title="Refund Policy"
      subtitle="Straightforward rules on free materials, tutoring quotes, cancellations, rescheduling, and refunds."
      lastUpdated="December 29, 2026"
      intro={[
        'This Refund Policy explains how cancellations, rescheduling, and refunds work for A+ Mentality tutoring services.',
        'Right now, all core learning materials are free and online payment collection is not live yet. This page is prepared in advance for transparency before mobile money launches.',
      ]}
      sections={SECTIONS}
      callout={{
        title: 'Fair resolution first',
        body: 'If anything goes wrong with a tutoring quote or scheduled session, reach out to kafiswegchimputu@gmail.com or WhatsApp +260 772 231 300 (Mon–Fri, 08:00–17:00 CAT) and we will work with you directly.',
      }}
    />
  );
}
