import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Refund Policy — A+ Mentality',
  description: 'Plain-English refund and cancellation policy for A+ Mentality tutoring.',
};

export default function RefundPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Link>

      <div className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
        <strong>Draft for review:</strong> This policy is a plain-English draft prepared for review before online payments launch.
      </div>

      <h1 className="mt-6 text-3xl font-bold tracking-tight text-foreground">
        Refund Policy
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-6 text-sm sm:text-base leading-relaxed text-foreground/90">
        <section>
          <h2 className="text-lg font-semibold text-foreground">1. Free study materials</h2>
          <p className="mt-2 text-muted-foreground">
            Course materials, lecture slides, past papers, and open textbooks on A+ Mentality are free. No payment or refund applies to free materials.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">2. Tutoring payments (coming soon)</h2>
          <p className="mt-2 text-muted-foreground">
            We do not collect online payments yet. Mobile money (Airtel, MTN and Zamtel) is coming soon. Any price shown on a tutoring request is saved as a quote only.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">3. Cancellations and rescheduling</h2>
          <p className="mt-2 text-muted-foreground">
            When tutoring payments go live, if a tutor cancels a session or cannot deliver a paid session, you will be offered a free reschedule or a full refund of that session. Each tutoring session lasts up to 2 hours.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">4. How to ask for help</h2>
          <p className="mt-2 text-muted-foreground">
            If you have a question about a tutoring quote or refund, contact us at{' '}
            <a
              href="mailto:kafiswegchimputu@gmail.com"
              className="font-medium text-primary hover:underline underline-offset-4"
            >
              kafiswegchimputu@gmail.com
            </a>{' '}
            or via WhatsApp on +260 772 231 300.
          </p>
        </section>
      </div>
    </main>
  );
}
