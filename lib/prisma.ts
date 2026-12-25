import './env'; // Loads local .env (outside prod/Vercel) and validates environment variables

import { PrismaPg } from "@prisma/adapter-pg";
// Prisma ORM 8 contract code is currently unused and disabled.
// import postgres from "@prisma/orm-postgres/runtime";
// import { contractFromJson } from "@prisma/orm-postgres/static";
// import type { Contract } from "../generated/prisma8/contract.d";
// import contractJson from "../generated/prisma8/contract.json" with { type: "json" };
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL?.trim();
if (connectionString) {
  if (process.env.NODE_ENV !== "production") {
    const host = connectionString.split("@")[1]?.split("/")[0];
    console.log(`🔌 Prisma connecting to: ${host}`);
  } else {
    console.log('🔌 Prisma client initialized with DATABASE_URL');
  }
}

/**
 * Detect whether a Prisma error is transient and safe to retry.
 */
function isTransientError(error: unknown): boolean {
  const err = error as { message?: unknown; code?: unknown } | null | undefined;
  const message = typeof err?.message === 'string' ? err.message.toLowerCase() : '';
  const code = typeof err?.code === 'string' ? err.code : '';

  // Prisma / Postgres transient error codes
  const transientCodes = ['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2025', 'P2028', 'P2030', 'P2034'];
  if (transientCodes.includes(code)) {
    return true;
  }

  // Transient error message patterns
  const transientKeywords = [
    'connection',
    'timed out',
    'timeout',
    'econnreset',
    'econnrefused',
    'cannot reach',
    'terminated',
    'pool',
    'too many clients',
    'retry',
    'lock wait timeout',
    'deadlock',
  ];

  if (transientKeywords.some((kw) => message.includes(kw))) {
    return true;
  }

  // Network errors
  if (message.includes('fetch failed') || message.includes('network')) {
    return true;
  }

  return false;
}

/**
 * Retry an async operation with exponential backoff for transient errors.
 */
async function withRetry<T>(fn: () => Promise<T>, attempts = 3, delayMs = 100): Promise<T> {
  let lastError: unknown;
  let delay = delayMs;

  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      if (!isTransientError(err)) throw err;
      if (i === attempts - 1) throw err;

      if (process.env.NODE_ENV === 'development') {
        console.log(`[Prisma retry] Attempt ${i + 1} failed, retrying in ${delay}ms...`, err instanceof Error ? err.message : String(err));
      }

      await new Promise((r) => setTimeout(r, delay));
      delay *= 2; // Exponential backoff: 100ms → 200ms → 400ms
    }
  }

  throw lastError;
}

// Prisma 7.x requires either an adapter or an accelerateUrl.
// - accelerateUrl: only for Prisma Accelerate HTTP connections (prisma:// or prisma+postgres:// protocol)
// - adapter: for all standard PostgreSQL TCP connections including Prisma Postgres pooled (pooled.db.prisma.io)
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Only use accelerateUrl if the URL actually starts with prisma:// or prisma+postgres://
const isAccelerate = (connectionString?.startsWith('prisma://') || connectionString?.startsWith('prisma+postgres://')) ?? false;

function createBasePrismaClient(): PrismaClient {
  if (!connectionString) {
    const message =
      'DATABASE_URL environment variable is required. Set DATABASE_URL before starting the application.';
    // Allow Next.js static build analysis to import modules without a live DB,
    // while still failing immediately if any query is attempted.
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      return new Proxy({} as PrismaClient, {
        get(_target, prop) {
          if (prop === '$extends') {
            return () => createBasePrismaClient();
          }
          throw new Error(message);
        },
      });
    }
    throw new Error(message);
  }

  if (isAccelerate) {
    console.log('🔌 Prisma using Accelerate (HTTP) via accelerateUrl');
    return (
      globalForPrisma.prisma ??
      new PrismaClient({
        accelerateUrl: connectionString,
        log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
      })
    );
  }

  // Standard PostgreSQL TCP connection, including Prisma Postgres pooled (pooled.db.prisma.io)
  const adapterType = connectionString.includes('pooled.db.prisma.io') ? 'Pooled TCP' : 'Direct TCP';
  console.log(`🔌 Prisma using ${adapterType} via @prisma/adapter-pg`);
  return (
    globalForPrisma.prisma ??
    new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    })
  );
}

const basePrisma: PrismaClient = createBasePrismaClient();

// Cache the client globally for ALL environments, not just development.
// In production, without this, each serverless invocation creates a new client
// and exhausts the connection pool.
if (connectionString) {
  globalForPrisma.prisma = basePrisma;
}

// Prisma v7 removed $use middleware. Use $extends with $allOperations instead.
// This adds automatic retry to ALL Prisma queries, protecting every DB query
// in the app from transient failures (connection pool, timeout, network errors).
export const prisma = basePrisma.$extends({
  query: {
    $allOperations: async ({ args, query }: {
      model?: string;
      operation: string;
      args: unknown;
      query: (args: unknown) => Promise<unknown>;
    }) => {
      // Skip retry for transaction queries — they have their own retry logic
      if ((args as { _transactionId?: unknown } | null | undefined)?._transactionId) {
        return query(args);
      }

      // Retry all non-transaction queries on transient failures
      return withRetry(
        () => query(args),
        3, // 3 attempts
        100 // Start with 100ms delay (100ms → 200ms → 400ms)
      );
    },
  },
});

// Prisma ORM 8 client (disabled — contract file missing)
// export const contract = contractFromJson<Contract>(contractJson);
// export const db = postgres({ url: connectionString ?? '', contract });