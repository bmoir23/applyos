import {
  CACHE_TTL_MS,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
} from "@/lib/heatmap/constants";
import type { HeatmapSnapshot } from "@/lib/heatmap/types";

type CacheEntry = {
  expiresAt: number;
  snapshot: HeatmapSnapshot;
};

const queryCache = new Map<string, CacheEntry>();
const rateBuckets = new Map<string, number[]>();

export function readCachedSnapshot(
  signature: string,
  now = Date.now(),
): HeatmapSnapshot | null {
  const entry = queryCache.get(signature);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    queryCache.delete(signature);
    return null;
  }
  return {
    ...entry.snapshot,
    matrix: { ...entry.snapshot.matrix, sourceMode: "cache" },
  };
}

export function writeCachedSnapshot(
  signature: string,
  snapshot: HeatmapSnapshot,
  now = Date.now(),
): void {
  queryCache.set(signature, {
    snapshot,
    expiresAt: now + CACHE_TTL_MS,
  });
}

export function consumeRateLimit(
  key: string,
  now = Date.now(),
): { ok: true } | { ok: false; retryAfterSec: number } {
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateBuckets.get(key) ?? []).filter((stamp) => stamp > windowStart);
  if (recent.length >= RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((recent[0]! + RATE_LIMIT_WINDOW_MS - now) / 1000),
    );
    rateBuckets.set(key, recent);
    return { ok: false, retryAfterSec };
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return { ok: true };
}

export function resetHeatmapGuards(): void {
  queryCache.clear();
  rateBuckets.clear();
}
