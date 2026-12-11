import { GUESS_RATE_LIMIT_PER_MIN } from './config';

// Sliding-window in-memory rate limiter (10 guesses / minute per reader)
const buckets = new Map<string, number[]>();

export function checkGuessRateLimit(
  key: string,
  nowMs = Date.now(),
  limit = GUESS_RATE_LIMIT_PER_MIN,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const timestamps = buckets.get(key) || [];
  const cutoff = nowMs - windowMs;
  const recent = timestamps.filter((t) => t > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, recent);
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0, remaining: limit - recent.length };
}

export function resetRateLimits(): void {
  buckets.clear();
}
