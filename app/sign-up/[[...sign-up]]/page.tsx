import { SignUp } from '@clerk/nextjs';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export default function SignUpPage() {
  return (
    <AuthGlassShell mode="sign-up">
      <SignUp
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        fallbackRedirectUrl="/onboarding"
        appearance={liquidGlassAuthAppearance}
      />
    </AuthGlassShell>
  );
}
