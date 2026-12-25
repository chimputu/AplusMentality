import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import PricingClient from './components/PricingClient';

export const metadata: Metadata = {
  title: 'Pricing — A+ Mentality',
  description:
    'All study materials, past papers, lecture slides, videos, and quizzes are 100% free. Pay only when you book live tutoring.',
};

export default async function PricingPage() {
  let isSignedIn = false;
  try {
    const { userId } = await auth();
    isSignedIn = Boolean(userId);
  } catch {
    isSignedIn = false;
  }

  return <PricingClient isSignedIn={isSignedIn} />;
}
