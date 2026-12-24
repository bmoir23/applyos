import { describe, expect, it } from "vitest";

import {
  consumeRateLimit,
  readCachedSnapshot,
  resetHeatmapGuards,
  writeCachedSnapshot,
} from "@/lib/heatmap/cache";
import { FIXTURE_AS_OF, INSUFFICIENT_SAMPLE_MESSAGE } from "@/lib/heatmap/constants";
import { loadFixturePostings } from "@/lib/heatmap/fixtures";
import {
  DEFAULT_HEATMAP_PARAMS,
  heatmapParamsToSearchParams,
  heatmapQuerySignature,
  parseHeatmapSearchParams,
} from "@/lib/heatmap/params";
import {
  estimateResponseLatencyDays,
  scoreHeatmapMatrix,
  scorePostingGhostRisk,
  weekdayActivity,
} from "@/lib/heatmap/scorer";
import { fixtureSummarizer } from "@/lib/heatmap/summarizer";
import { renderHeatmapSvg, wrapFooterUrl } from "@/lib/heatmap/svg";
import {
  INDICATORS,
  type HeatmapParams,
  type HeatmapSnapshot,
  type JobPostingSignal,
} from "@/lib/heatmap/types";

describe("heatmap params", () => {
  it("round-trips shareable query state", () => {
    const params = {
      ...DEFAULT_HEATMAP_PARAMS,
      role: "product manager",
      industry: "fintech",
      workMode: "remote" as const,
      company: "Cobalt Pay",
      ats: "greenhouse" as const,
      indicators: ["ghost_risk_index", "comp_transparency"] as HeatmapParams["indicators"],
      format: "portrait" as const,
      theme: "signal" as const,
      utmCampaign: "li-heatmap",
      utmContent: "fintech-pm",
    };
    const parsed = parseHeatmapSearchParams(heatmapParamsToSearchParams(params));
    expect(parsed).toEqual({
      ...params,
      indicators: ["ghost_risk_index", "comp_transparency"],
    });
    expect(heatmapQuerySignature(parsed)).toContain("product manager");
  });
});

describe("fixture aggregator", () => {
  it("filters saas software engineer listings", () => {
    const postings = loadFixturePostings(DEFAULT_HEATMAP_PARAMS);
    expect(postings.length).toBeGreaterThan(8);
    expect(postings.every((posting) => posting.industry === "saas")).toBe(true);
  });

  it("returns a thin sample for an unmatched company filter", () => {
    const postings = loadFixturePostings({
      ...DEFAULT_HEATMAP_PARAMS,
      company: "NoSuchCompany",
    });
    expect(postings).toHaveLength(0);
  });
});

describe("heuristic scorer", () => {
  it("raises ghost risk when pay is missing and the listing is stale", () => {
    const fresh = samplePosting({
      salaryMin: 140000,
      salaryMax: 180000,
      postedAt: "2026-12-20T00:00:00.000Z",
      description:
        "Senior Software Engineer on a named squad with a published interview loop and salary band.",
    });
    const ghosty = samplePosting({
      postedAt: "2026-10-01T00:00:00.000Z",
      description: "Always hiring for pipeline roles.",
      applyUrl: "https://boards.greenhouse.io/northline",
      repostCount: 3,
    });
    const asOf = Date.parse(FIXTURE_AS_OF);
    expect(scorePostingGhostRisk(ghosty, asOf)).toBeGreaterThan(
      scorePostingGhostRisk(fresh, asOf),
    );
    expect(estimateResponseLatencyDays(ghosty, asOf)).toBeGreaterThan(
      estimateResponseLatencyDays(fresh, asOf),
    );
  });

  it("marks insufficient samples and labels cell n", () => {
    const empty = scoreHeatmapMatrix([], DEFAULT_HEATMAP_PARAMS, {
      asOf: FIXTURE_AS_OF,
    });
    expect(empty.insufficient).toBe(true);
    expect(empty.insufficientMessage).toBe(INSUFFICIENT_SAMPLE_MESSAGE);

    const postings = loadFixturePostings(DEFAULT_HEATMAP_PARAMS);
    const matrix = scoreHeatmapMatrix(postings, DEFAULT_HEATMAP_PARAMS, {
      asOf: FIXTURE_AS_OF,
      sourceMode: "fixture",
    });
    expect(matrix.insufficient).toBe(false);
    expect(matrix.rows.length).toBeGreaterThan(0);
    expect(matrix.rows[0]?.cells[0]?.n).toBeGreaterThan(0);
    expect(matrix.disclaimer).toMatch(/not verified ATS telemetry/i);
  });

  it("keeps every selected indicator, including repost churn", () => {
    const params = {
      ...DEFAULT_HEATMAP_PARAMS,
      indicators: [...INDICATORS],
    };
    const postings = loadFixturePostings(params);
    const matrix = scoreHeatmapMatrix(postings, params, {
      asOf: FIXTURE_AS_OF,
      sourceMode: "fixture",
    });
    expect(matrix.indicators).toEqual([...INDICATORS]);
    expect(matrix.columnMeta.map((column) => column.id)).toEqual([...INDICATORS]);
    expect(matrix.rows[0]?.cells.map((cell) => cell.indicator)).toEqual([
      ...INDICATORS,
    ]);
    expect(matrix.indicators).toContain("repost_churn");
  });

  it("renders posting cadence as weekday activity", () => {
    const postings = loadFixturePostings(DEFAULT_HEATMAP_PARAMS);
    const activity = weekdayActivity(postings);
    expect(activity.kind).toBe("weekday");
    expect(activity.buckets).toHaveLength(7);
    expect(activity.buckets.map((bucket) => bucket.label)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    const matrix = scoreHeatmapMatrix(postings, DEFAULT_HEATMAP_PARAMS, {
      asOf: FIXTURE_AS_OF,
    });
    const cadence = matrix.rows[0]?.cells.find(
      (cell) => cell.indicator === "posting_cadence",
    );
    expect(cadence?.activity?.buckets).toHaveLength(7);
    expect(cadence?.activity?.peakLabel).toBeTruthy();
  });
});

describe("fixture summarizer", () => {
  it("returns three deterministic headlines and a LinkedIn draft", () => {
    const postings = loadFixturePostings(DEFAULT_HEATMAP_PARAMS);
    const matrix = scoreHeatmapMatrix(postings, DEFAULT_HEATMAP_PARAMS, {
      asOf: FIXTURE_AS_OF,
    });
    const takeaways = fixtureSummarizer({
      params: DEFAULT_HEATMAP_PARAMS,
      matrix,
      slug: "software-engineer-saas-any-abcd1234",
    });
    expect(takeaways.summarizer).toBe("fixture");
    expect(takeaways.headlines).toHaveLength(3);
    expect(takeaways.linkedinDraft).toContain("applyos.me");
    expect(takeaways.linkedinDraft).toMatch(/not verified ATS telemetry/i);
  });
});

describe("svg renderer", () => {
  it("includes branding, methodology footer, and LinkedIn dimensions", () => {
    const postings = loadFixturePostings(DEFAULT_HEATMAP_PARAMS);
    const matrix = scoreHeatmapMatrix(postings, DEFAULT_HEATMAP_PARAMS, {
      asOf: FIXTURE_AS_OF,
    });
    const snapshot: HeatmapSnapshot = {
      id: "11111111-1111-1111-1111-111111111111",
      slug: "software-engineer-saas-any-abcd1234",
      params: DEFAULT_HEATMAP_PARAMS,
      matrix,
      takeaways: fixtureSummarizer({
        params: DEFAULT_HEATMAP_PARAMS,
        matrix,
        slug: "software-engineer-saas-any-abcd1234",
      }),
      createdAt: FIXTURE_AS_OF,
    };
    const svg = renderHeatmapSvg(snapshot);
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="627"');
    expect(svg).toContain("applyos.me");
    expect(svg).toContain("not ATS telemetry");
    expect(svg).toContain("Pinemetric");
    expect(svg).toContain("Harborstack");
    expect(svg).toContain("Northline");
    expect(svg).not.toContain("Pineme…");
    const share =
      "https://applyos.me/h/software-engineer-saas-any-abcd1234?utm_source=linkedin&utm_medium=heatmap";
    expect(wrapFooterUrl(share, 92).join("")).toBe(share);
    expect(svg).toContain("utm_source=linkedin");
    expect(svg).toContain("utm_medium=heatmap");
    expect(svg).not.toContain("utm_medium=heat…");
  });

  it("keeps cadence peak labels, sample size, and bars from overlapping", () => {
    const params = {
      ...DEFAULT_HEATMAP_PARAMS,
      workMode: "remote" as const,
      indicators: [...INDICATORS],
    };
    const postings = loadFixturePostings(params);
    const matrix = scoreHeatmapMatrix(postings, params, {
      asOf: FIXTURE_AS_OF,
    });
    const snapshot: HeatmapSnapshot = {
      id: "22222222-2222-2222-2222-222222222222",
      slug: "software-engineer-saas-remote-cadence",
      params,
      matrix,
      takeaways: fixtureSummarizer({
        params,
        matrix,
        slug: "software-engineer-saas-remote-cadence",
      }),
      createdAt: FIXTURE_AS_OF,
    };
    const svg = renderHeatmapSvg(snapshot);
    const peaks = [
      ...svg.matchAll(
        /<text x="([\d.]+)" y="([\d.]+)"[^>]*>Peak ([^<]+)<\/text>/g,
      ),
    ];
    expect(peaks.length).toBeGreaterThan(0);
    const bars = [
      ...svg.matchAll(
        /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="1" fill="[^"]+" opacity="0.85" \/>/g,
      ),
    ];
    expect(bars.length).toBeGreaterThan(0);

    for (const peak of peaks) {
      const peakX = Number(peak[1]);
      const peakY = Number(peak[2]);
      const nearbyBars = bars.filter((bar) => {
        const barX = Number(bar[1]);
        const barBottom = Number(bar[2]) + Number(bar[4]);
        return Math.abs(barX - peakX) < 70 && barBottom <= peakY && peakY - barBottom < 40;
      });
      expect(nearbyBars.length).toBeGreaterThan(0);
      const lowestBarBottom = Math.max(
        ...nearbyBars.map((bar) => Number(bar[2]) + Number(bar[4])),
      );
      expect(peakY - lowestBarBottom).toBeGreaterThanOrEqual(12);

      const nLabels = [
        ...svg.matchAll(
          new RegExp(
            `<text x="${peak[1]}" y="([\\d.]+)"[^>]*>n=\\d+</text>`,
            "g",
          ),
        ),
      ]
        .map((match) => Number(match[1]))
        .filter((y) => y > peakY && y - peakY < 24);
      expect(nLabels).toHaveLength(1);
      const nY = nLabels[0] ?? 0;
      expect(nY - peakY).toBeGreaterThanOrEqual(12);

      const lowLabels = [
        ...svg.matchAll(
          new RegExp(
            `<text x="${peak[1]}" y="([\\d.]+)"[^>]*>low sample</text>`,
            "g",
          ),
        ),
      ]
        .map((match) => Number(match[1]))
        .filter((y) => y > nY && y - nY < 20);
      if (lowLabels.length > 0) {
        expect(lowLabels[0] - nY).toBeGreaterThanOrEqual(10);
      }
    }
  });
});

describe("cache and rate limit", () => {
  it("returns cached snapshots and blocks burst traffic", () => {
    resetHeatmapGuards();
    const snapshot = {
      id: "id",
      slug: "slug",
      matrix: { sourceMode: "fixture" },
    } as HeatmapSnapshot;
    writeCachedSnapshot("sig", snapshot, 1_000);
    expect(readCachedSnapshot("sig", 1_100)?.matrix.sourceMode).toBe("cache");
    expect(readCachedSnapshot("sig", 1_000 + 31 * 60 * 1000)).toBeNull();

    for (let i = 0; i < 8; i += 1) {
      expect(consumeRateLimit("ip", 5_000 + i).ok).toBe(true);
    }
    expect(consumeRateLimit("ip", 5_100).ok).toBe(false);
  });
});

function samplePosting(
  overrides: Partial<JobPostingSignal> = {},
): JobPostingSignal {
  return {
    id: "sample",
    company: "Northline",
    title: "Software Engineer",
    roleFamily: "software engineer",
    industry: "saas",
    workMode: "remote",
    ats: "greenhouse",
    location: "Remote",
    postedAt: "2026-12-10T00:00:00.000Z",
    lastSeenAt: FIXTURE_AS_OF,
    applyUrl: "https://boards.greenhouse.io/northline/jobs/12",
    sourceUrl: "https://jobs.example/northline/se",
    description:
      "Software Engineer shipping product with TypeScript and a published salary band for the role.",
    repostCount: 0,
    applyStepsEstimate: 3,
    ...overrides,
  };
}
