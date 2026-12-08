const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;
const clients = new Map<string, number[]>();

/** Small process-local limiter; production instances should also use edge/platform limits. */
export function checkRateLimit(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  const recent = (clients.get(key) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    clients.set(key, recent);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000)) };
  }
  recent.push(now);
  clients.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
