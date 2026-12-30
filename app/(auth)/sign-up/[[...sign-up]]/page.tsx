import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { AuthFormFallback } from '@/components/auth/auth-form-fallback';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export const metadata: Metadata = {
  title: 'Register',
};

export default function SignUpPage() {
  return (
    <SignUp
      routing="path"
      path="/sign-up"
      signInUrl="/sign-in"
      fallbackRedirectUrl="/onboarding"
      fallback={<AuthFormFallback />}
      appearance={liquidGlassAuthAppearance}
    />
  );
}
