import "server-only";

import { randomUUID } from "node:crypto";

import { aggregateHeatmapPostings } from "@/lib/heatmap/aggregator";
import {
  consumeRateLimit,
  readCachedSnapshot,
  writeCachedSnapshot,
} from "@/lib/heatmap/cache";
import { heatmapQuerySignature, parseHeatmapParams } from "@/lib/heatmap/params";
import { scoreHeatmapMatrix } from "@/lib/heatmap/scorer";
import { saveHeatmapSnapshot } from "@/lib/heatmap/store";
import { summarizeHeatmap } from "@/lib/heatmap/summarizer";
import type { HeatmapParams, HeatmapSnapshot } from "@/lib/heatmap/types";

export async function generateHeatmapSnapshot(input: {
  params: unknown;
  rateLimitKey: string;
}): Promise<
  | { ok: true; snapshot: HeatmapSnapshot; cached: boolean }
  | { ok: false; status: 429; retryAfterSec: number }
> {
  const params = parseHeatmapParams(input.params);
  const signature = heatmapQuerySignature(params);
  const cached = readCachedSnapshot(signature);
  if (cached) {
    return { ok: true, snapshot: cached, cached: true };
  }

  const limit = consumeRateLimit(input.rateLimitKey);
  if (!limit.ok) {
    return { ok: false, status: 429, retryAfterSec: limit.retryAfterSec };
  }

  const aggregated = await aggregateHeatmapPostings(params);
  const matrix = scoreHeatmapMatrix(aggregated.postings, params, {
    asOf: aggregated.asOf,
    sourceMode: aggregated.sourceMode,
  });
  const id = randomUUID();
  const slug = buildSlug(params, id);
  const takeaways = await summarizeHeatmap({ params, matrix, slug });
  const snapshot: HeatmapSnapshot = {
    id,
    slug,
    params,
    matrix,
    takeaways,
    createdAt: new Date().toISOString(),
  };
  await saveHeatmapSnapshot(snapshot);
  writeCachedSnapshot(signature, snapshot);
  return { ok: true, snapshot, cached: false };
}

function buildSlug(params: HeatmapParams, id: string): string {
  const parts = [
    slugify(params.role) || "role",
    slugify(params.industry) || "industry",
    params.workMode,
    id.slice(0, 8),
  ];
  return parts.join("-").slice(0, 160);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}
