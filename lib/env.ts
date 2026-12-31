import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Load local .env files only outside production/Vercel serverless runtimes.
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });
}

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const optionalString = () => z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = () => z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalEmail = () => z.preprocess(emptyToUndefined, z.string().email().optional());

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).refine(
    (val) => {
      try { new URL(val); return true; } catch { return false; }
    },
    { message: 'DATABASE_URL must be a valid URL (e.g. postgresql://...)' }
  ),
  CLERK_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),
  CLERK_WEBHOOK_SECRET: optionalString(),
  NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.string().url().optional().default('http://localhost:3000')),
  // AI features — optional; missing key means AI chat will fail gracefully at runtime
  OPENROUTER_API_KEY: optionalString(),
  GROQ_API_KEY: optionalString(),
  GROQ_MODEL: optionalString(),
  // File upload features — optional; missing keys mean uploads will fail gracefully at runtime
  CLOUDINARY_CLOUD_NAME: optionalString(),
  CLOUDINARY_API_KEY: optionalString(),
  CLOUDINARY_API_SECRET: optionalString(),
  // Cloudflare R2 private materials storage
  CLOUDFLARE_R2_ACCOUNT_ID: optionalString(),
  CLOUDFLARE_R2_BUCKET: optionalString(),
  CLOUDFLARE_R2_ACCESS_KEY_ID: optionalString(),
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: optionalString(),
  // Email (Brevo)
  BREVO_API_KEY: optionalString(),
  EMAIL_FROM: optionalEmail(),
  EMAIL_FROM_NAME: optionalString(),
  EMAIL_REPLY_TO: optionalEmail(),
  // Upstash Redis
  UPSTASH_REDIS_REST_URL: optionalUrl(),
  UPSTASH_REDIS_REST_TOKEN: optionalString(),
  // Observability (Sentry)
  SENTRY_DSN: optionalString(),
  NEXT_PUBLIC_SENTRY_DSN: optionalString(),
});

export type AppEnv = z.infer<typeof envSchema>;

const CRITICAL_FIELDS = [
  'DATABASE_URL',
  'CLERK_SECRET_KEY',
  'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
] as const;

function readRawEnv(source: NodeJS.ProcessEnv): AppEnv {
  return {
    DATABASE_URL: source.DATABASE_URL || '',
    CLERK_SECRET_KEY: source.CLERK_SECRET_KEY || '',
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: source.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '',
    CLERK_WEBHOOK_SECRET: source.CLERK_WEBHOOK_SECRET || undefined,
    NEXT_PUBLIC_SITE_URL: source.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    OPENROUTER_API_KEY: source.OPENROUTER_API_KEY || undefined,
    GROQ_API_KEY: source.GROQ_API_KEY || undefined,
    GROQ_MODEL: source.GROQ_MODEL || undefined,
    CLOUDINARY_CLOUD_NAME: source.CLOUDINARY_CLOUD_NAME || undefined,
    CLOUDINARY_API_KEY: source.CLOUDINARY_API_KEY || undefined,
    CLOUDINARY_API_SECRET: source.CLOUDINARY_API_SECRET || undefined,
    CLOUDFLARE_R2_ACCOUNT_ID: source.CLOUDFLARE_R2_ACCOUNT_ID || undefined,
    CLOUDFLARE_R2_BUCKET: source.CLOUDFLARE_R2_BUCKET || undefined,
    CLOUDFLARE_R2_ACCESS_KEY_ID: source.CLOUDFLARE_R2_ACCESS_KEY_ID || undefined,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: source.CLOUDFLARE_R2_SECRET_ACCESS_KEY || undefined,
    BREVO_API_KEY: source.BREVO_API_KEY || undefined,
    EMAIL_FROM: source.EMAIL_FROM || undefined,
    EMAIL_FROM_NAME: source.EMAIL_FROM_NAME || undefined,
    EMAIL_REPLY_TO: source.EMAIL_REPLY_TO || undefined,
    UPSTASH_REDIS_REST_URL: source.UPSTASH_REDIS_REST_URL || undefined,
    UPSTASH_REDIS_REST_TOKEN: source.UPSTASH_REDIS_REST_TOKEN || undefined,
    SENTRY_DSN: source.SENTRY_DSN || undefined,
    NEXT_PUBLIC_SENTRY_DSN: source.NEXT_PUBLIC_SENTRY_DSN || undefined,
  };
}

export function validateEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  // Never run runtime env validation during `next build` (static generation / route collection).
  if (source.NEXT_PHASE === 'phase-production-build') {
    return readRawEnv(source);
  }

  const parsed = envSchema.safeParse(source);
  if (parsed.success) {
    return parsed.data;
  }

  const missing = parsed.error.flatten().fieldErrors;
  const criticalMissing = CRITICAL_FIELDS.filter((key) => missing[key]?.length);
  const isProductionRuntime = source.NODE_ENV === 'production';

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

  return readRawEnv(source);
}

export const env: AppEnv = validateEnv();
