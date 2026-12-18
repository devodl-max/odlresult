import type { NextRequest } from 'next/server';
import { db } from './db';

/**
 * Fixed-window counters stored in Postgres so limits hold across restarts and across
 * multiple app instances. Falls back to process memory if the database is unreachable.
 */

interface Counter {
  count: number;
  expiresAt: number; // epoch ms
}

const memoryStore = new Map<string, Counter>();
let warnedFallback = false;

function memoryHit(key: string, windowSeconds: number): Counter {
  const now = Date.now();
  const existing = memoryStore.get(key);
  if (!existing || existing.expiresAt < now) {
    const fresh = { count: 1, expiresAt: now + windowSeconds * 1000 };
    memoryStore.set(key, fresh);
    return fresh;
  }
  existing.count += 1;
  return existing;
}

function memoryPeek(key: string): number {
  const existing = memoryStore.get(key);
  return existing && existing.expiresAt >= Date.now() ? existing.count : 0;
}

function warnFallback(error: unknown) {
  if (warnedFallback) return;
  warnedFallback = true;
  console.error('[rate-limit] Database store unavailable, using in-memory counters:', error);
}

/** Atomically increments the counter for `key`, starting a new window if the old one expired. */
async function hit(key: string, windowSeconds: number): Promise<Counter> {
  try {
    const rows = await db.$queryRaw<Array<{ count: number; expiresAt: Date }>>`
      INSERT INTO "ssu_results"."RateLimit" ("key", "count", "expiresAt")
      VALUES (${key}, 1, NOW() + (${windowSeconds}::int * INTERVAL '1 second'))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."expiresAt" < NOW() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" < NOW() THEN EXCLUDED."expiresAt" ELSE "RateLimit"."expiresAt" END
      RETURNING "count", "expiresAt"`;

    // Opportunistic cleanup of expired windows
    if (Math.random() < 0.01) {
      db.rateLimit.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
    }

    return { count: Number(rows[0].count), expiresAt: rows[0].expiresAt.getTime() };
  } catch (error) {
    warnFallback(error);
    return memoryHit(key, windowSeconds);
  }
}

async function peek(key: string): Promise<number> {
  try {
    const row = await db.rateLimit.findUnique({ where: { key } });
    return row && row.expiresAt.getTime() >= Date.now() ? row.count : 0;
  } catch (error) {
    warnFallback(error);
    return memoryPeek(key);
  }
}

/**
 * Counts every request for `identifier`; blocks once `limit` is exceeded within the window.
 */
export async function checkRateLimit(
  identifier: string,
  limit: number = 60,
  windowSeconds: number = 60
): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
  const counter = await hit(`ratelimit:${identifier}`, windowSeconds);
  return {
    success: counter.count <= limit,
    limit,
    remaining: Math.max(0, limit - counter.count),
    reset: Math.ceil(counter.expiresAt / 1000),
  };
}

// Failed attempts allowed per account before it is locked for the rest of the window
export const STUDENT_LOCKOUT = { maxFailures: 10, windowSeconds: 15 * 60 };
export const ADMIN_LOCKOUT = { maxFailures: 5, windowSeconds: 15 * 60 };

/**
 * Per-account failure tracking. Unlike IP limits, this cannot be bypassed by rotating
 * IP addresses, so it is what actually stops DOB / password guessing.
 */
export async function isLockedOut(accountKey: string, maxFailures: number): Promise<boolean> {
  return (await peek(`lockout:${accountKey}`)) >= maxFailures;
}

export async function recordFailedAttempt(accountKey: string, windowSeconds: number): Promise<void> {
  await hit(`lockout:${accountKey}`, windowSeconds);
}

export async function clearFailedAttempts(accountKey: string): Promise<void> {
  const key = `lockout:${accountKey}`;
  memoryStore.delete(key);
  try {
    await db.rateLimit.deleteMany({ where: { key } });
  } catch {
    // Counter expires on its own
  }
}

/**
 * Client IP for rate limiting. X-Forwarded-For is client-controlled except for the entries
 * appended by our own proxies, so take the entry added by the outermost trusted proxy
 * (TRUSTED_PROXY_COUNT hops from the right) instead of the spoofable left-most value.
 */
export function getClientIp(req: NextRequest): string {
  const hops = Math.max(1, parseInt(process.env.TRUSTED_PROXY_COUNT || '1', 10) || 1);
  const forwarded = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (forwarded.length > 0) {
    return forwarded[Math.max(0, forwarded.length - hops)];
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}
