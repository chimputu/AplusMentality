const isolatedDatabaseUrl = 'postgresql://materials_test:materials_test@127.0.0.1:1/materials_e2e?schema=public';

export function getMaterialsE2EServerEnvironment(): Record<string, string> {
  return {
    DATABASE_URL: isolatedDatabaseUrl,
    DIRECT_URL: isolatedDatabaseUrl,
    NEXT_TELEMETRY_DISABLED: '1',
    MATERIALS_E2E: '1',
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:31847',
    NODE_OPTIONS: '--dns-result-order=ipv4first',
    CLERK_SECRET_KEY: 'sk_test_e2e_local_only_not_a_real_secret',
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_Y2xlcmsubG9jYWxob3N0JA==',
    NEXT_PUBLIC_CLERK_DOMAIN: 'clerk.localhost',
    CLERK_TELEMETRY_DISABLED: '1',
    SENTRY_DSN: '',
    NEXT_PUBLIC_SENTRY_DSN: '',
    SENTRY_AUTH_TOKEN: '',
    UPSTASH_REDIS_REST_URL: '',
    UPSTASH_REDIS_REST_TOKEN: '',
    R2_ACCOUNT_ID: '',
    R2_ACCESS_KEY_ID: '',
    R2_SECRET_ACCESS_KEY: '',
    R2_BUCKET_NAME: '',
    MATERIAL_SCAN_WEBHOOK_SECRET: '',
  };
}
