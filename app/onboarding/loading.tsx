import { Loader2 } from 'lucide-react';

export default function OnboardingLoading() {
  return (
    <div className="min-h-dvh bg-muted dark:bg-card flex items-center justify-center p-4">
      <div className="text-center">
        <Loader2 className="h-12 w-12 text-primary animate-spin mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-foreground mb-2">
          Loading your profile...
        </h2>
        <p className="text-muted-foreground">
          Please wait while we prepare your onboarding.
        </p>
      </div>
    </div>
  );
}
