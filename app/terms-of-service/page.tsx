import type { Metadata } from 'next';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms and conditions for using the A+ Mentality learning platform.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/terms-of-service`,
  },
};

const SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    title: 'Acceptance of Terms',
    items: [
      'By creating an account or using A+ Mentality, you agree to these Terms of Service and our Privacy Policy.',
      'These terms apply to all visitors, students, tutors, lecturers, and institutional administrators.',
      'If you do not agree with these terms, please stop using the platform.',
    ],
  },
  {
    id: 'accounts',
    title: 'Accounts & Accuracy',
    items: [
      'You must be at least 16 years old to register an account on A+ Mentality.',
      'You must provide your real, accurate name and valid contact details so tutors and administrators can identify you properly.',
      'Keep your sign-in credentials confidential and notify us immediately if you suspect unauthorised access.',
      'Do not create duplicate accounts to bypass enrolment limits, assessment rules, or moderation actions.',
    ],
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use & Academic Integrity',
    items: [
      'Use A+ Mentality solely for legitimate educational, revision, and teaching purposes.',
      'Do not upload malicious, unlawful, harassing, or infringing content.',
      'Do not scrape, reverse-engineer, overload, or attempt to bypass access controls or security protections.',
      'Maintain academic integrity: do not cheat, impersonate another student, or share active exam answers without authorisation.',
    ],
  },
  {
    id: 'tutoring-and-pricing',
    title: 'Tutoring Services & Transparent Pricing',
    intro: 'Core study materials are free. Optional tutoring is priced per course based on admin-assigned workload levels:',
    items: [
      'Study materials, lecture slides, past papers, and curated open textbooks are free (K0).',
      'Group tutoring (2 or more students on the same course): from K100 per student per course.',
      'Individual (1-on-1) tutoring per course: Standard K150, Heavy K200, Very heavy K250. If a course has no workload level yet, it is quoted between K150 and K250 before you book.',
      'Online, Physical, and Hybrid sessions share the same course price. Each tutoring session lasts up to 2 hours.',
      'Your exact price is calculated on the server and saved with your tutoring request so later pricing updates do not alter an existing quote.',
      'Tutors must be reviewed and approved before offering sessions and must maintain respectful, professional conduct.',
    ],
    note: 'Online payment collection is not live yet. Mobile money (Airtel, MTN, and Zamtel) is coming soon.',
  },
  {
    id: 'intellectual-property',
    title: 'Intellectual Property & Open Resources',
    items: [
      'Platform software, branding, original graphics, and assessment tools belong to A+ Mentality or its licensors.',
      'Open textbooks linked on A+ Mentality remain under their publishers’ original licences (such as OpenStax and Open Textbook Library) and link directly to official sources.',
      'Lecturer-provided notes and institutional papers are shared only where permission exists.',
      'Do not redistribute, resell, or publicly mirror protected platform materials without prior written permission.',
    ],
  },
  {
    id: 'liability',
    title: 'Availability & Limitation of Liability',
    items: [
      'A+ Mentality is provided on an “as is” and “as available” basis without warranties of uninterrupted or error-free operation.',
      'We do not guarantee specific exam grades or academic outcomes; your results depend on your own study and assessment performance.',
      'To the fullest extent permitted by law, A+ Mentality is not liable for indirect, incidental, or consequential damages arising from platform use.',
    ],
  },
  {
    id: 'governing-law',
    title: 'Governing Law & Disputes',
    items: [
      'These terms are governed by the laws of the Republic of Zambia.',
      'We encourage raising any concern with our support team first so we can resolve it informally and fairly.',
      'If a dispute cannot be resolved through good-faith negotiation, it may be referred to mediation or arbitration in Lusaka, Zambia.',
    ],
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      activePath="/terms-of-service"
      title="Terms of Service"
      subtitle="Clear rules governing accounts, acceptable use, intellectual property, and tutoring on A+ Mentality."
      lastUpdated="December 29, 2026"
      intro={[
        'Welcome to A+ Mentality. These Terms of Service explain your rights and responsibilities when accessing our website, study materials, assessments, and tutoring tools.',
        'We wrote these terms in plain English so students, tutors, and universities know exactly what to expect.',
      ]}
      sections={SECTIONS}
      callout={{
        title: 'Questions about these terms?',
        body: 'Contact us at kafiswegchimputu@gmail.com or via WhatsApp on +260 772 231 300 (Mon–Fri, 08:00–17:00 CAT).',
      }}
    />
  );
}
