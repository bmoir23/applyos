import { z } from "zod";

import { INDICATOR_META } from "@/lib/heatmap/constants";
import { buildPublicHeatmapUrl } from "@/lib/heatmap/params";
import type {
  HeatmapMatrix,
  HeatmapParams,
  HeatmapTakeaways,
} from "@/lib/heatmap/types";

const takeawaySchema = z.object({
  headlines: z.tuple([z.string(), z.string(), z.string()]),
  linkedinDraft: z.string().min(40),
});

export async function summarizeHeatmap(input: {
  params: HeatmapParams;
  matrix: HeatmapMatrix;
  slug: string;
}): Promise<HeatmapTakeaways> {
  const fixture = fixtureSummarizer(input);
  if (!canUseModel()) return fixture;

  try {
    const { generateStructured } = await import("@/lib/ai");
    const modeled = await generateStructured(takeawaySchema, [
      {
        role: "system",
        content:
          "Write three concise headline takeaways and a LinkedIn post draft from hiring-signal heatmap estimates. Never claim verified ATS telemetry. Mention sample size and that figures are public-listing heuristics.",
      },
      {
        role: "user",
        content: JSON.stringify({
          params: input.params,
          totalN: input.matrix.totalN,
          rows: input.matrix.rows.map((row) => ({
            company: row.label,
            n: row.n,
            cells: row.cells.map((cell) => ({
              indicator: cell.indicator,
              raw: cell.raw,
              n: cell.n,
              confidence: cell.confidence,
            })),
          })),
        }),
      },
    ]);
    return { ...modeled, summarizer: "model" };
  } catch {
    return fixture;
  }
}

export function fixtureSummarizer(input: {
  params: HeatmapParams;
  matrix: HeatmapMatrix;
  slug: string;
}): HeatmapTakeaways {
  const shareUrl = buildPublicHeatmapUrl(input.slug, input.params);
  if (input.matrix.insufficient || input.matrix.rows.length === 0) {
    return {
      headlines: [
        "Insufficient sample size—broaden filters",
        `Only ${input.matrix.totalN} public listings matched this scope.`,
        "Widen role, industry, or work mode to rebuild the heatmap.",
      ],
      linkedinDraft: [
        "I tried to snapshot hiring signals for this search, but the public sample was too thin to chart.",
        "ApplyOS only publishes a heatmap when the listing sample is large enough to label confidence and caveats.",
        shareUrl,
      ].join("\n\n"),
      summarizer: "fixture",
    };
  }

  const ghost = extreme(input.matrix, "ghost_risk_index", "max");
  const pay = extreme(input.matrix, "comp_transparency", "max");
  const stale = extreme(input.matrix, "stale_listing_rate", "max");
  const fresh = extreme(input.matrix, "fresh_req_ratio", "max");

  const headlines: [string, string, string] = [
    ghost
      ? `${ghost.row} shows the highest ghost-risk estimate (${formatRaw(ghost.raw, "ghost_risk_index")}, n=${ghost.n}).`
      : `${input.matrix.rows[0]?.label ?? "This sample"} leads the current company set (n=${input.matrix.rows[0]?.n ?? 0}).`,
    pay
      ? `${pay.row} leads listed-pay transparency at ${formatRaw(pay.raw, "comp_transparency")} (n=${pay.n}).`
      : `Pay transparency varies across ${input.matrix.rows.length} companies in this sample.`,
    stale && fresh
      ? `${stale.row} has the stale-listing share (${formatRaw(stale.raw, "stale_listing_rate")}); ${fresh.row} has the freshest req mix.`
      : `These are Signal Estimates from ${input.matrix.totalN} public listings, not ATS telemetry.`,
  ];

  const linkedinDraft = [
    `Hiring-signal snapshot: ${titleCase(input.params.role)} · ${input.params.industry} · ${input.params.workMode}.`,
    headlines[0],
    headlines[1],
    "These are ApplyOS Signal Estimates from public listings — sample sizes and caveats are on the chart. Not verified ATS telemetry.",
    shareUrl,
  ].join("\n\n");

  return { headlines, linkedinDraft, summarizer: "fixture" };
}

function canUseModel(): boolean {
  return Boolean(
    process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL,
  );
}

function extreme(
  matrix: HeatmapMatrix,
  indicator: HeatmapMatrix["indicators"][number],
  direction: "max" | "min",
): { row: string; raw: number; n: number } | null {
  if (!matrix.indicators.includes(indicator)) return null;
  let best: { row: string; raw: number; n: number } | null = null;
  for (const row of matrix.rows) {
    const cell = row.cells.find((item) => item.indicator === indicator);
    if (!cell || cell.raw == null) continue;
    if (
      !best ||
      (direction === "max" ? cell.raw > best.raw : cell.raw < best.raw)
    ) {
      best = { row: row.label, raw: cell.raw, n: cell.n };
    }
  }
  return best;
}

function formatRaw(
  raw: number,
  indicator: HeatmapMatrix["indicators"][number],
): string {
  const unit = INDICATOR_META[indicator].unit;
  if (unit === "%") return `${raw}%`;
  if (unit === "days") return `${raw}d`;
  return String(raw);
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
