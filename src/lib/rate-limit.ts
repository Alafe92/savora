import type { NextRequest } from "next/server";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitEntry>();
const MAX_LOCAL_BUCKETS = 5_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function getClientIp(req: NextRequest): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "local";
}

function pruneExpiredBuckets(now: number) {
  if (buckets.size < MAX_LOCAL_BUCKETS) return;
  for (const [k, entry] of buckets) {
    if (now >= entry.resetAt) {
      buckets.delete(k);
    }
  }
}

/**
 * In-memory sliding window fallback when distributed Redis is not configured.
 */
export function checkRateLimit(
  key: string,
  limit: number = 20,
  windowMs: number = 60_000
): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

/**
 * Distributed rate limiter: uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL
 * and UPSTASH_REDIS_REST_TOKEN are configured; falls back cleanly to in-memory limiter.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit: number = 20,
  windowMs: number = 60_000
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, limit, windowMs);
  }

  const windowBucket = Math.floor(Date.now() / windowMs);
  const redisKey = `rl:${key}:${windowBucket}`;
  const ttlSecs = Math.max(1, Math.ceil(windowMs / 1000));
  const resetAt = (windowBucket + 1) * windowMs;

  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, ttlSecs, "NX"],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const results = (await res.json()) as Array<{ result?: number }>;
    const count = Number(results[0]?.result ?? 1);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}
