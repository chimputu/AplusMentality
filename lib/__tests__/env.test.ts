import { describe, expect, it } from 'vitest';
import { validateEnv } from '../env';

describe('validateEnv', () => {
  it('skips validation during next build (phase-production-build)', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      NEXT_PHASE: 'phase-production-build',
    });

    expect(result.DATABASE_URL).toBe('');
    expect(result.NEXT_PUBLIC_SITE_URL).toBe('http://localhost:3000');
  });

  it('throws in production runtime when critical env vars are missing', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
      })
    ).toThrow(/DATABASE_URL.*CLERK_SECRET_KEY.*NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY/);
  });

  it('passes in production runtime with only the 3 critical vars (EMAIL_FROM and others optional)', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/app?sslmode=verify-full',
      CLERK_SECRET_KEY: 'sk_live_example',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_example',
      EMAIL_FROM: '',
    });

    expect(result.DATABASE_URL).toContain('postgresql://');
    expect(result.EMAIL_FROM).toBeUndefined();
    expect(result.NEXT_PUBLIC_SITE_URL).toBe('http://localhost:3000');
  });
});
