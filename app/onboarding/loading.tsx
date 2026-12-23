import { BrandLoadingAnimation } from '@/components/ui/brand-loading-animation';

/**
 * Suspense loader for /onboarding right after sign-in. Plays the circling
 * brand animation immediately while the user's profile and role are resolved.
 */
export default function OnboardingLoading() {
  return <BrandLoadingAnimation loopCircling />;
}
