import type { Metadata } from 'next';
import { LegalPageShell, type LegalSection } from '@/components/legal/LegalPageShell';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how A+ Mentality collects, uses, stores, and protects your personal data.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/privacy-policy`,
  },
};

const SECTIONS: LegalSection[] = [
  {
    id: 'information-collected',
    title: 'Information We Collect',
    intro: 'We collect only the information needed to operate your account and deliver relevant university learning tools.',
    items: [
      'Account details you provide during sign-up, such as your full name, email address, and optional phone number.',
      'Academic profile details, including your university, programme, year of study, semester, and course enrolments.',
      'Assessment activity, saved quiz answers, grades, and feedback records linked to your enrolments.',
      'Tutor application details, including qualifications, teaching subjects, and verification documents.',
      'Basic technical and usage data (device type, browser, security logs, and error reports) to keep the platform reliable.',
      'Messages or course requests you submit through our support channels or request forms.',
    ],
  },
  {
    id: 'how-we-use-data',
    title: 'How We Use Your Information',
    items: [
      'To authenticate your sign-in securely and manage your student, tutor, lecturer, or admin account.',
      'To match you with the right courses, past papers, practice assessments, and open textbooks.',
      'To process tutoring requests and save the quoted course price before you confirm a booking.',
      'To review and verify tutor applications so students can connect with approved tutors.',
      'To send essential account, enrolment, and assessment notifications.',
      'To detect abuse, prevent spam, improve platform speed, and meet legal obligations.',
    ],
  },
  {
    id: 'storage-and-security',
    title: 'Data Storage, Processors & Security',
    intro: 'We apply industry-standard safeguards to protect personal data in transit and at rest.',
    items: [
      'Application data is stored in PostgreSQL databases with encrypted connections (TLS 1.2+).',
      'Authentication and session management are handled by Clerk (SOC 2 compliant identity provider).',
      'Error monitoring uses Sentry with personally identifiable information (PII) filtering enabled.',
      'Access to student records, tutor applications, and uploaded files is strictly scoped by role and university.',
      'We do not sell, rent, or trade your personal information to advertisers or third parties.',
    ],
  },
  {
    id: 'cookies-and-preferences',
    title: 'Cookies & Local Preferences',
    items: [
      'Essential cookies keep you signed in and protect your account from unauthorised access (always active).',
      'Functional preferences remember display settings such as light or dark theme.',
      'Optional analytics cookies help us understand page usage so we can improve lessons and load times.',
      'You can accept, reject, or adjust optional cookie categories at any time using our cookie notice.',
    ],
  },
  {
    id: 'data-retention',
    title: 'Data Retention & Deletion',
    items: [
      'We keep your account information for as long as your account remains active or as required to provide the service.',
      'When you request account deletion, we remove direct account identifiers and tutor verification documents within 30 days.',
      'Where permitted by law, de-identified academic history or shared course content may be retained to preserve platform integrity.',
    ],
  },
  {
    id: 'your-rights',
    title: 'Your Privacy Rights',
    intro: 'Under the Data Protection Act of Zambia and comparable privacy standards, you have the right to:',
    items: [
      'Request a copy of the personal data we hold about you.',
      'Ask us to correct inaccurate, outdated, or incomplete details (such as your full name or academic profile).',
      'Request deletion of your account and associated personal data.',
      'Withdraw consent for optional cookies or non-essential communications at any time.',
      'Raise a complaint with a relevant data protection authority if you believe your rights were infringed.',
    ],
    note: 'To exercise any of these rights, email kafiswegchimputu@gmail.com. We aim to respond to all privacy requests within 30 days.',
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      activePath="/privacy-policy"
      title="Privacy Policy"
      subtitle="A clear explanation of how A+ Mentality collects, uses, stores, and protects your personal information."
      lastUpdated="December 29, 2026"
      intro={[
        'A+ Mentality respects your privacy and is committed to protecting the personal data of students, tutors, lecturers, and university administrators across Zambia.',
        'This policy explains what information we collect, why we collect it, how we secure it, and the choices you have. It is written to align with the Data Protection Act of Zambia and modern security best practices.',
      ]}
      sections={SECTIONS}
      callout={{
        title: 'Changes to this policy',
        body: 'If we make meaningful updates to how we handle your data (for example, when online mobile money payments launch), we will update the date at the top of this page and notify users where appropriate.',
      }}
    />
  );
}
