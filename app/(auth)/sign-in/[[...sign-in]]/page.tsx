import type { Metadata } from 'next';
import { SignIn } from '@clerk/nextjs';
import { AuthFormFallback } from '@/components/auth/auth-form-fallback';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export const metadata: Metadata = {
  title: 'Sign In',
};

export default function SignInPage() {
  return (
    <SignIn
      routing="path"
      path="/sign-in"
      signUpUrl="/sign-up"
      fallbackRedirectUrl="/onboarding"
      fallback={<AuthFormFallback />}
      appearance={liquidGlassAuthAppearance}
    />
  );
}
