import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Load local .env files only outside production/Vercel serverless runtimes.
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });
}

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).refine(
    (val) => {
      try { new URL(val); return true; } catch { return false; }
    },
    { message: 'DATABASE_URL must be a valid URL (e.g. postgresql://...)' }
  ),
  CLERK_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),
  CLERK_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional().default('http://localhost:3000'),
  // AI features — optional; missing key means AI chat will fail gracefully at runtime
  OPENROUTER_API_KEY: z.string().optional(),
  // File upload features — optional; missing keys mean uploads will fail gracefully at runtime
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  // Cloudflare R2 private materials storage
  CLOUDFLARE_R2_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_R2_BUCKET: z.string().optional(),
  CLOUDFLARE_R2_ACCESS_KEY_ID: z.string().optional(),
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: z.string().optional(),
  // Email (Brevo)
  BREVO_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
  EMAIL_FROM_NAME: z.string().optional(),
  EMAIL_REPLY_TO: z.string().email().optional(),
  // Upstash Redis
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  // Observability (Sentry)
  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

const CRITICAL_FIELDS = [
  'DATABASE_URL',
  'CLERK_SECRET_KEY',
  'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
] as const;

export function validateEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (parsed.success) {
    return parsed.data;
  }

  const missing = parsed.error.flatten().fieldErrors;
  const criticalMissing = CRITICAL_FIELDS.filter((key) => missing[key]?.length);
  const isBuildPhase = source.NEXT_PHASE === 'phase-production-build';
  const isProductionRuntime = source.NODE_ENV === 'production' && !isBuildPhase;

  if (criticalMissing.length > 0) {
    const message =
      `Missing or invalid critical environment variables: ${criticalMissing.join(', ')}. ` +
      'Set these in your deployment environment before starting the application.';

    if (isProductionRuntime) {
      throw new Error(message);
    }

    if (source.NODE_ENV !== 'test') {
      console.error(`⚠️ ${message}`);
    }
  } else if (source.NODE_ENV !== 'test') {
    console.warn('⚠️ Invalid optional env vars:', missing);
  }

  // Warn about missing optional but important feature keys outside tests
  if (source.NODE_ENV !== 'test') {
    const featureFields: Record<string, string> = {
      OPENROUTER_API_KEY: 'AI chat and insights features',
      CLOUDINARY_CLOUD_NAME: 'File upload features (tutor photos, past papers)',
      CLOUDINARY_API_KEY: 'File upload features (tutor photos, past papers)',
      CLOUDINARY_API_SECRET: 'File upload features (tutor photos, past papers)',
      UPSTASH_REDIS_REST_URL: 'Redis caching and rate limiting',
      UPSTASH_REDIS_REST_TOKEN: 'Redis caching and rate limiting',
      BREVO_API_KEY: 'Transactional email delivery',
      EMAIL_FROM: 'Transactional email delivery',
    };
    const featureMissing = Object.keys(featureFields).filter((key) => !source[key]);
    if (featureMissing.length > 0) {
      const featuresAffected = [...new Set(featureMissing.map((k) => featureFields[k]))];
      console.warn(
        `⚠️ Missing optional env vars: ${featureMissing.join(', ')}. ` +
        `Affected features: ${featuresAffected.join('; ')}.`
      );
    }
  }

  return {
    DATABASE_URL: source.DATABASE_URL || '',
    CLERK_SECRET_KEY: source.CLERK_SECRET_KEY || '',
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: source.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '',
    CLERK_WEBHOOK_SECRET: source.CLERK_WEBHOOK_SECRET,
    NEXT_PUBLIC_SITE_URL: source.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    OPENROUTER_API_KEY: source.OPENROUTER_API_KEY,
    CLOUDINARY_CLOUD_NAME: source.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: source.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: source.CLOUDINARY_API_SECRET,
    CLOUDFLARE_R2_ACCOUNT_ID: source.CLOUDFLARE_R2_ACCOUNT_ID,
    CLOUDFLARE_R2_BUCKET: source.CLOUDFLARE_R2_BUCKET,
    CLOUDFLARE_R2_ACCESS_KEY_ID: source.CLOUDFLARE_R2_ACCESS_KEY_ID,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: source.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    BREVO_API_KEY: source.BREVO_API_KEY,
    EMAIL_FROM: source.EMAIL_FROM,
    EMAIL_FROM_NAME: source.EMAIL_FROM_NAME,
    EMAIL_REPLY_TO: source.EMAIL_REPLY_TO,
    UPSTASH_REDIS_REST_URL: source.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: source.UPSTASH_REDIS_REST_TOKEN,
    SENTRY_DSN: source.SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_DSN: source.NEXT_PUBLIC_SENTRY_DSN,
  };
}

export const env: AppEnv = validateEnv();
