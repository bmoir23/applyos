import {
  DISCLAIMER,
  FRESH_REQ_DAYS,
  INDICATOR_META,
  INSUFFICIENT_SAMPLE_MESSAGE,
  METHODOLOGY,
  MIN_CELL_SAMPLE,
  MIN_TOTAL_SAMPLE,
  STALE_LISTING_DAYS,
  WEEKDAY_LABELS,
} from "@/lib/heatmap/constants";
import type {
  ConfidenceLevel,
  HeatmapActivity,
  HeatmapCell,
  HeatmapMatrix,
  HeatmapParams,
  HeatmapRow,
  IndicatorId,
  JobPostingSignal,
} from "@/lib/heatmap/types";

export function scoreHeatmapMatrix(
  postings: JobPostingSignal[],
  params: HeatmapParams,
  options: {
    asOf?: string;
    sourceMode?: HeatmapMatrix["sourceMode"];
  } = {},
): HeatmapMatrix {
  const asOf = options.asOf ?? new Date().toISOString();
  const asOfMs = Date.parse(asOf);
  const grouped = groupByCompany(postings);
  const rows: HeatmapRow[] = [...grouped.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([company, jobs]) => ({
      key: company,
      label: company,
      n: jobs.length,
      cells: params.indicators.map((indicator) =>
        scoreCell(indicator, jobs, asOfMs),
      ),
    }));

  const totalN = postings.length;
  const insufficient = totalN < MIN_TOTAL_SAMPLE;

  return {
    asOf,
    sourceMode: options.sourceMode ?? "fixture",
    methodology: METHODOLOGY,
    disclaimer: DISCLAIMER,
    totalN,
    insufficient,
    insufficientMessage: insufficient ? INSUFFICIENT_SAMPLE_MESSAGE : null,
    indicators: params.indicators,
    rows: insufficient ? [] : rows,
    columnMeta: params.indicators.map((id) => ({
      id,
      label: INDICATOR_META[id].label,
      unit: INDICATOR_META[id].unit,
      higherIsWorse: INDICATOR_META[id].higherIsWorse,
      description: INDICATOR_META[id].description,
    })),
  };
}

export function scorePostingGhostRisk(
  posting: JobPostingSignal,
  asOfMs: number,
): number {
  const ageDays = listingAgeDays(posting, asOfMs);
  let score = 8;
  if (posting.salaryMin == null || posting.salaryMax == null) score += 25;
  if (ageDays > 45) score += 20;
  else if (ageDays > STALE_LISTING_DAYS) score += 10;
  if (posting.repostCount >= 2) score += 15;
  else if (posting.repostCount >= 1) score += 8;
  if (posting.description.trim().length < 140) score += 15;
  if (/\balways hiring\b|\bpipeline\b/i.test(posting.description)) score += 10;
  if (isGenericApplyUrl(posting.applyUrl)) score += 10;
  if (posting.workMode === "onsite" && !/\bonsite\b/i.test(posting.location)) {
    score += 5;
  }
  return clamp(score, 0, 100);
}

export function estimateResponseLatencyDays(
  posting: JobPostingSignal,
  asOfMs: number,
): number {
  const ghost = scorePostingGhostRisk(posting, asOfMs);
  const ageDays = listingAgeDays(posting, asOfMs);
  let days = 6 + ageDays / 12 + ghost / 18;
  if (posting.ats === "workday") days += 3;
  if (posting.ats === "ashby" || posting.ats === "greenhouse") days -= 1.5;
  return round1(clamp(days, 2, 45));
}

function scoreCell(
  indicator: IndicatorId,
  jobs: JobPostingSignal[],
  asOfMs: number,
): HeatmapCell {
  const n = jobs.length;
  const confidence = confidenceFor(n);
  const lowSample = n < MIN_CELL_SAMPLE;
  if (n === 0) {
    return {
      indicator,
      raw: null,
      score: null,
      n,
      confidence,
      lowSample: true,
      caveat: "No listings in this bucket.",
    };
  }

  const raw = aggregateIndicator(indicator, jobs, asOfMs);
  const activity =
    indicator === "posting_cadence" ? weekdayActivity(jobs) : undefined;
  return {
    indicator,
    raw,
    score: normalizeIndicator(indicator, raw),
    n,
    confidence,
    lowSample,
    caveat: lowSample
      ? `Low sample (n=${n}). Treat as directional only.`
      : INDICATOR_META[indicator].description,
    ...(activity ? { activity } : {}),
  };
}

export function weekdayActivity(jobs: JobPostingSignal[]): HeatmapActivity {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const job of jobs) {
    const day = new Date(job.postedAt).getUTCDay();
    const index = day === 0 ? 6 : day - 1;
    counts[index] += 1;
  }
  const buckets = WEEKDAY_LABELS.map((label, index) => ({
    label,
    value: counts[index] ?? 0,
  }));
  const peak = buckets.reduce((best, bucket) =>
    bucket.value > best.value ? bucket : best,
  );
  return {
    kind: "weekday",
    peakLabel: peak.value > 0 ? peak.label : "—",
    buckets,
  };
}

function aggregateIndicator(
  indicator: IndicatorId,
  jobs: JobPostingSignal[],
  asOfMs: number,
): number {
  switch (indicator) {
    case "ghost_risk_index":
      return round1(mean(jobs.map((job) => scorePostingGhostRisk(job, asOfMs))));
    case "response_latency_days":
      return round1(
        mean(jobs.map((job) => estimateResponseLatencyDays(job, asOfMs))),
      );
    case "stale_listing_rate":
      return round1(
        (jobs.filter((job) => listingAgeDays(job, asOfMs) > STALE_LISTING_DAYS)
          .length /
          jobs.length) *
          100,
      );
    case "repost_churn":
      return round1(mean(jobs.map((job) => job.repostCount)));
    case "comp_transparency":
      return round1(
        (jobs.filter((job) => job.salaryMin != null && job.salaryMax != null)
          .length /
          jobs.length) *
          100,
      );
    case "fresh_req_ratio":
      return round1(
        (jobs.filter((job) => listingAgeDays(job, asOfMs) <= FRESH_REQ_DAYS)
          .length /
          jobs.length) *
          100,
      );
    case "apply_friction":
      return round1(mean(jobs.map((job) => job.applyStepsEstimate)));
    case "posting_cadence": {
      const activity = weekdayActivity(jobs);
      const peak = Math.max(...activity.buckets.map((bucket) => bucket.value), 0);
      return peak;
    }
    default: {
      const exhaustive: never = indicator;
      return exhaustive;
    }
  }
}

function normalizeIndicator(indicator: IndicatorId, raw: number): number {
  switch (indicator) {
    case "ghost_risk_index":
    case "stale_listing_rate":
    case "comp_transparency":
    case "fresh_req_ratio":
      return clamp(raw, 0, 100);
    case "response_latency_days":
      return clamp((raw / 30) * 100, 0, 100);
    case "repost_churn":
      return clamp((raw / 3) * 100, 0, 100);
    case "apply_friction":
      return clamp((raw / 8) * 100, 0, 100);
    case "posting_cadence":
      return clamp((raw / 4) * 100, 0, 100);
    default: {
      const exhaustive: never = indicator;
      return exhaustive;
    }
  }
}

function confidenceFor(n: number): ConfidenceLevel {
  if (n >= 12) return "high";
  if (n >= 5) return "medium";
  if (n >= MIN_CELL_SAMPLE) return "low";
  return "insufficient";
}

function groupByCompany(
  postings: JobPostingSignal[],
): Map<string, JobPostingSignal[]> {
  const grouped = new Map<string, JobPostingSignal[]>();
  for (const posting of postings) {
    const list = grouped.get(posting.company) ?? [];
    list.push(posting);
    grouped.set(posting.company, list);
  }
  return grouped;
}

function listingAgeDays(posting: JobPostingSignal, asOfMs: number): number {
  return Math.max(0, (asOfMs - Date.parse(posting.postedAt)) / 86_400_000);
}

function isGenericApplyUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname.split("/").filter(Boolean).length <= 1;
  } catch {
    return true;
  }
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
