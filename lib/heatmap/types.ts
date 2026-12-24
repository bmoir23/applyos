export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const INDICATORS = [
  "ghost_risk_index",
  "response_latency_days",
  "stale_listing_rate",
  "repost_churn",
  "comp_transparency",
  "fresh_req_ratio",
  "apply_friction",
  "posting_cadence",
] as const;
export type IndicatorId = (typeof INDICATORS)[number];

export const HEATMAP_FORMATS = ["landscape", "portrait"] as const;
export type HeatmapFormat = (typeof HEATMAP_FORMATS)[number];

export const HEATMAP_THEMES = ["ink", "paper", "signal"] as const;
export type HeatmapTheme = (typeof HEATMAP_THEMES)[number];

export const ATS_FILTERS = [
  "greenhouse",
  "lever",
  "ashby",
  "workday",
] as const;
export type AtsFilter = (typeof ATS_FILTERS)[number];

export type HeatmapParams = {
  role: string;
  industry: string;
  workMode: WorkMode | "any";
  company: string;
  ats: AtsFilter | "";
  indicators: IndicatorId[];
  format: HeatmapFormat;
  theme: HeatmapTheme;
  utmCampaign: string;
  utmContent: string;
};

export type JobPostingSignal = {
  id: string;
  company: string;
  title: string;
  roleFamily: string;
  industry: string;
  workMode: WorkMode;
  ats: AtsFilter;
  location: string;
  postedAt: string;
  lastSeenAt: string;
  salaryMin?: number;
  salaryMax?: number;
  applyUrl: string;
  sourceUrl: string;
  description: string;
  repostCount: number;
  applyStepsEstimate: number;
};

export type ConfidenceLevel = "high" | "medium" | "low" | "insufficient";

export type HeatmapActivityBucket = {
  label: string;
  value: number;
};

export type HeatmapActivity = {
  kind: "weekday";
  peakLabel: string;
  buckets: HeatmapActivityBucket[];
};

export type HeatmapCell = {
  indicator: IndicatorId;
  raw: number | null;
  score: number | null;
  n: number;
  confidence: ConfidenceLevel;
  lowSample: boolean;
  caveat: string;
  activity?: HeatmapActivity;
};

export type HeatmapRow = {
  key: string;
  label: string;
  n: number;
  cells: HeatmapCell[];
};

export type HeatmapMatrix = {
  asOf: string;
  sourceMode: "fixture" | "live" | "cache";
  methodology: string;
  disclaimer: string;
  totalN: number;
  insufficient: boolean;
  insufficientMessage: string | null;
  indicators: IndicatorId[];
  rows: HeatmapRow[];
  columnMeta: Array<{
    id: IndicatorId;
    label: string;
    unit: string;
    higherIsWorse: boolean;
    description: string;
  }>;
};

export type HeatmapTakeaways = {
  headlines: [string, string, string];
  linkedinDraft: string;
  summarizer: "model" | "fixture";
};

export type HeatmapSnapshot = {
  id: string;
  slug: string;
  params: HeatmapParams;
  matrix: HeatmapMatrix;
  takeaways: HeatmapTakeaways;
  createdAt: string;
};
