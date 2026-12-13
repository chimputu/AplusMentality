import { SignUp } from '@clerk/nextjs';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export default function SignUpPage() {
  return (
    <SignUp
      routing="path"
      path="/sign-up"
      signInUrl="/sign-in"
      fallbackRedirectUrl="/onboarding"
      appearance={liquidGlassAuthAppearance}
    />
  );
}
