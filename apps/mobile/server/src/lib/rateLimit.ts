import { TRPCError } from '@trpc/server';
import crypto from 'node:crypto';
import { lt, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/index.js';
import { rateLimitBuckets } from '../db/schema.js';

export interface RateLimitOptions {
  /** Logical scope name, e.g. 'auth.signIn.ip' */
  scope: string;
  /** Identifier such as client IP or normalized email */
  identifier: string;
  /** Max allowed requests per window */
  limit: number;
  /** Window duration in milliseconds */
  windowMs: number;
}

function hashBucketKey(scope: string, identifier: string): string {
  return crypto
    .createHash('sha256')
    .update(`${scope}:${identifier.trim().toLowerCase()}`)
    .digest('hex');
}

/**
 * Persistent fixed-window rate limiter backed by libSQL `rate_limit_buckets`.
 * Works across Vercel serverless instances without requiring Redis.
 */
export async function enforceRateLimit(
  db: AppDatabase,
  options: RateLimitOptions
): Promise<void> {
  if (process.env.TOP1_DISABLE_RATE_LIMIT === 'true') {
    return;
  }

  const now = Date.now();
  const bucketKey = hashBucketKey(options.scope, options.identifier);
  const resetAtMs = now + options.windowMs;

  if (now % 50 === 0) {
    await db
      .delete(rateLimitBuckets)
      .where(lt(rateLimitBuckets.windowResetAtMs, now))
      .catch(() => undefined);
  }

  const rows = await db
    .insert(rateLimitBuckets)
    .values({
      bucketKey,
      count: 1,
      windowResetAtMs: resetAtMs,
    })
    .onConflictDoUpdate({
      target: rateLimitBuckets.bucketKey,
      set: {
        count: sql`CASE WHEN ${rateLimitBuckets.windowResetAtMs} <= ${now} THEN 1 ELSE ${rateLimitBuckets.count} + 1 END`,
        windowResetAtMs: sql`CASE WHEN ${rateLimitBuckets.windowResetAtMs} <= ${now} THEN ${resetAtMs} ELSE ${rateLimitBuckets.windowResetAtMs} END`,
      },
    })
    .returning({
      count: rateLimitBuckets.count,
      windowResetAtMs: rateLimitBuckets.windowResetAtMs,
    });

  const current = rows[0];
  if (current && current.count > options.limit) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests. Please wait a moment and try again.',
    });
  }
}
