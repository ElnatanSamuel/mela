const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

// shortcut: in-memory Map resets per instance; move to Redis/DB when scaling horizontally
const attempts = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export function checkPinRateLimit(key: string): boolean {
  const now = Date.now();
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) {
      if (v.resetAt <= now) attempts.delete(k);
    }
  }
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < MAX_ATTEMPTS;
}

export function recordPinFailure(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearPinFailures(key: string): void {
  attempts.delete(key);
}
