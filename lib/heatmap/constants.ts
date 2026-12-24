import type { IndicatorId } from "@/lib/heatmap/types";

export const MIN_TOTAL_SAMPLE = 8;
export const MIN_CELL_SAMPLE = 5;
export const CACHE_TTL_MS = 30 * 60 * 1000;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const RATE_LIMIT_MAX = 8;
export const STALE_LISTING_DAYS = 30;
export const FRESH_REQ_DAYS = 14;
export const FIXTURE_AS_OF = "2026-12-23T00:00:00.000Z";

export const INDICATOR_META: Record<
  IndicatorId,
  {
    label: string;
    shortLabel: string;
    unit: string;
    higherIsWorse: boolean;
    description: string;
  }
> = {
  ghost_risk_index: {
    label: "Ghost risk index",
    shortLabel: "Ghost risk",
    unit: "0–100",
    higherIsWorse: true,
    description:
      "Heuristic estimate from listing age, missing pay, vague copy, and reposts. Not ATS telemetry.",
  },
  response_latency_days: {
    label: "Response latency",
    shortLabel: "Latency (d)",
    unit: "days",
    higherIsWorse: true,
    description:
      "Estimated days-to-first-response from public listing patterns. Not verified recruiter SLAs.",
  },
  stale_listing_rate: {
    label: "Stale listing rate",
    shortLabel: "Stale %",
    unit: "%",
    higherIsWorse: true,
    description: "Share of sampled listings older than 30 days.",
  },
  repost_churn: {
    label: "Repost churn",
    shortLabel: "Reposts",
    unit: "avg",
    higherIsWorse: true,
    description: "Average observed repost count in the sample.",
  },
  comp_transparency: {
    label: "Comp transparency",
    shortLabel: "Pay listed",
    unit: "%",
    higherIsWorse: false,
    description: "Share of sampled listings that publish a salary range.",
  },
  fresh_req_ratio: {
    label: "Fresh req ratio",
    shortLabel: "Fresh %",
    unit: "%",
    higherIsWorse: false,
    description: "Share of sampled listings posted in the last 14 days.",
  },
  apply_friction: {
    label: "Apply friction",
    shortLabel: "Friction",
    unit: "steps",
    higherIsWorse: true,
    description:
      "Estimated application-step count from ATS patterns and apply URLs.",
  },
  posting_cadence: {
    label: "Posting cadence",
    shortLabel: "Cadence",
    unit: "weekday",
    higherIsWorse: false,
    description:
      "Day-of-week posting activity from public listing dates. Not a single weekly rate.",
  },
};

export const METHODOLOGY =
  "ApplyOS Hiring Signal Heatmaps aggregate public job listings into company buckets and compute transparent Signal Estimates. Each cell reports sample size (n), a confidence band, and a caveat. Figures are heuristics from public posting text, dates, pay disclosure, ATS apply paths, and observed reposts.";

export const DISCLAIMER =
  "Signal Estimates are not verified ATS telemetry, recruiter SLAs, or employer-reported hiring outcomes. Use them as directional public-market context, not as a factual claim about any company's internal process.";

export const INSUFFICIENT_SAMPLE_MESSAGE =
  "Insufficient sample size—broaden filters";

export const DEFAULT_INDICATORS: IndicatorId[] = [
  "ghost_risk_index",
  "response_latency_days",
  "stale_listing_rate",
  "repost_churn",
  "comp_transparency",
  "fresh_req_ratio",
  "apply_friction",
  "posting_cadence",
];

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
