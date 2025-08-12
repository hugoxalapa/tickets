import Redis from "ioredis";

let client: Redis | null = null;
export function getRedis() {
  if (process.env.REDIS_URL && !client) {
    client = new Redis(process.env.REDIS_URL);
  }
  return client;
}

export async function withTicketLock(ticketId: string, fn: () => Promise<any>) {
  const redis = getRedis();
  if (!redis) return fn(); // No redis, best-effort without lock

  const key = `lock:ticket:${ticketId}`;
  const token = `${Date.now()}-${Math.random()}`;
  const ttlMs = 2000;

  const ok = await redis.set(key, token, "PX", ttlMs, "NX");
  if (!ok) throw new Error("Seat is being processed, try again.");

  try {
    return await fn();
  } finally {
    // Best-effort delete
    const val = await redis.get(key);
    if (val === token) await redis.del(key);
  }
}
