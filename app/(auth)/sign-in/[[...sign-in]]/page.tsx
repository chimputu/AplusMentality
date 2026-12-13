import { SignIn } from '@clerk/nextjs';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export default function SignInPage() {
  return (
    <SignIn
      routing="path"
      path="/sign-in"
      signUpUrl="/sign-up"
      fallbackRedirectUrl="/onboarding"
      appearance={liquidGlassAuthAppearance}
    />
  );
}
