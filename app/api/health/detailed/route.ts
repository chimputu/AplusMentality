import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { getRedisClient } from '@/lib/cache';

/**
 * Detailed health check endpoint for administrators.
 * Validates database connectivity, table existence, environment variables,
 * and Clerk key mode. Restricted to ADMIN and SUPER_ADMIN roles.
 */
export async function GET() {
  // SECURITY: Require authentication and admin role
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { role: true },
  });

  if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 });
  }

  const start = Date.now();

  let database = 'unknown';
  let databaseDetails: string | null = null;
  let redis = 'unknown';
  let redisDetails: string | null = null;
  const tableChecks: Record<string, 'ok' | 'missing'> = {};
  const envChecks: Record<string, 'ok' | 'missing'> = {};
  let clerkKeyMode: 'test' | 'production' | 'unknown' = 'unknown';

  // Database connectivity
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'ok';
  } catch (err: unknown) {
    database = 'error';
    databaseDetails = (err instanceof Error ? err.message : String(err))?.slice(0, 200) || 'Connection failed';
  }

  // Redis connectivity
  const redisClient = getRedisClient();
  if (!redisClient) {
    redis = 'missing';
    redisDetails = 'UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN is not set';
  } else {
    try {
      const pong = await redisClient.ping();
      if (pong === 'PONG') {
        redis = 'ok';
      } else {
        redis = 'error';
        redisDetails = `Unexpected ping response: ${String(pong).slice(0, 100)}`;
      }
    } catch (err: unknown) {
      redis = 'error';
      redisDetails = (err instanceof Error ? err.message : String(err))?.slice(0, 200) || 'Connection failed';
    }
  }

  // Check required tables exist
  if (database === 'ok') {
    const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    const tableNames = tables.map((t) => t.table_name);

    const requiredTables = [
      'InstitutionChangeRequest',
      'Notification',
      'NotificationSeen',
      'OrganizationMembership',
      'TutorApplication',
      'User',
      'Institution',
    ];

    for (const table of requiredTables) {
      tableChecks[table] = tableNames.includes(table) ? 'ok' : 'missing';
    }
  }

  // Check Clerk environment variables
  const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;

  envChecks['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'] = clerkPublishableKey ? 'ok' : 'missing';
  envChecks['CLERK_SECRET_KEY'] = clerkSecretKey ? 'ok' : 'missing';

  // Detect test vs production keys
  if (clerkPublishableKey) {
    if (clerkPublishableKey.startsWith('pk_test_')) {
      clerkKeyMode = 'test';
    } else if (clerkPublishableKey.startsWith('pk_live_')) {
      clerkKeyMode = 'production';
    }
  }

  // Check other important env vars
  envChecks['DATABASE_URL'] = process.env.DATABASE_URL ? 'ok' : 'missing';
  envChecks['NEXT_PUBLIC_SITE_URL'] = process.env.NEXT_PUBLIC_SITE_URL ? 'ok' : 'missing';
  envChecks['UPSTASH_REDIS_REST_URL'] = process.env.UPSTASH_REDIS_REST_URL?.trim() ? 'ok' : 'missing';
  envChecks['UPSTASH_REDIS_REST_TOKEN'] = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ? 'ok' : 'missing';

  const missingTables = Object.entries(tableChecks)
    .filter(([, status]) => status === 'missing')
    .map(([name]) => name);

  const missingEnv = Object.entries(envChecks)
    .filter(([, status]) => status === 'missing')
    .map(([name]) => name);

  const elapsed = Date.now() - start;

  // Determine overall status
  let status = 'ok';
  if (database === 'error' || missingEnv.includes('DATABASE_URL')) {
    status = 'critical';
  } else if (missingTables.length > 0 || missingEnv.length > 0 || clerkKeyMode === 'test' || redis !== 'ok') {
    status = 'warning';
  }

  return NextResponse.json({
    status,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    checks: {
      database,
      databaseDetails,
      redis,
      redisDetails,
      tables: tableChecks,
      environment: envChecks,
      clerkKeyMode,
    },
    warnings: [
      ...missingTables.map((t) => `Missing database table: ${t}. Run "npx prisma db push" to sync schema.`),
      ...missingEnv.map((e) => `Missing environment variable: ${e}`),
      redis === 'error' ? `Redis health check failed: ${redisDetails || 'Connection failed'}` : null,
      clerkKeyMode === 'test' ? 'Clerk is using test keys (pk_test_). Some features may be limited in production.' : null,
    ].filter(Boolean) as string[],
    responseTime: `${elapsed}ms`,
  });
}
