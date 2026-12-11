import { SignIn } from '@clerk/nextjs';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';
import { liquidGlassAuthAppearance } from '@/lib/clerk/appearance';

export default function SignInPage() {
  return (
    <AuthGlassShell mode="sign-in">
      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/onboarding"
        appearance={liquidGlassAuthAppearance}
      />
    </AuthGlassShell>
  );
}
