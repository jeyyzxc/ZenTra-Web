import 'server-only';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { requireServerEnv } from '@/lib/env';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPool: pg.Pool | undefined;
};

function positiveInteger(name: string, fallback: number, maximum: number) {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
}

function createPrismaPool() {
  const pool = new pg.Pool({
    connectionString: requireServerEnv('DATABASE_URL'),
    // Keep each serverless instance deliberately small. Supavisor transaction
    // mode multiplexes these short-lived client pools onto the database.
    max: positiveInteger('DATABASE_POOL_MAX', process.env.NODE_ENV === 'production' ? 3 : 10, 20),
    connectionTimeoutMillis: positiveInteger('DATABASE_CONNECT_TIMEOUT_MS', 10_000, 60_000),
    idleTimeoutMillis: positiveInteger('DATABASE_IDLE_TIMEOUT_MS', 30_000, 120_000),
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    allowExitOnIdle: true,
  });
  pool.on('error', (error) => {
    console.error('[prisma] Idle PostgreSQL client error:', error.message);
  });
  return pool;
}

function createPrismaClient() {
  const pool = globalForPrisma.prismaPool ?? createPrismaPool();
  if (process.env.NODE_ENV !== 'production') globalForPrisma.prismaPool = pool;

  const adapter = new PrismaPg(pool, { disposeExternalPool: true });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

const TRANSIENT_CONNECTION_PATTERNS = [
  /server has closed the connection/i,
  /connection terminated unexpectedly/i,
  /connection ended unexpectedly/i,
  /client has encountered a connection error/i,
  /socket hang up/i,
  /\bECONNRESET\b/i,
  /\bEPIPE\b/i,
  /\bETIMEDOUT\b/i,
];

const TRANSIENT_PG_CODES = new Set(['57P01', '57P02', '57P03', '08006', '08003', '08000', 'P1017']);

export function isTransientDbConnectionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; message?: unknown; cause?: unknown };
  if (typeof candidate.code === 'string' && TRANSIENT_PG_CODES.has(candidate.code)) {
    return true;
  }
  if (
    typeof candidate.message === 'string' &&
    TRANSIENT_CONNECTION_PATTERNS.some((pattern) => pattern.test(candidate.message as string))
  ) {
    return true;
  }
  if (candidate.cause && candidate.cause !== error) {
    return isTransientDbConnectionError(candidate.cause);
  }
  return false;
}

/**
 * Retries an idempotent read query when PostgreSQL or a connection pooler closes
 * an idle socket between requests, preventing transient single-request failures.
 */
export async function withDbConnectionRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 1,
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= maxRetries || !isTransientDbConnectionError(error)) {
        throw error;
      }
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, 100 * attempt));
    }
  }
}
