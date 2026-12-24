import "server-only";

import { Firecrawl } from "firecrawl";

import { FIXTURE_AS_OF } from "@/lib/heatmap/constants";
import { filterPostings, loadFixturePostings } from "@/lib/heatmap/fixtures";
import type {
  AtsFilter,
  HeatmapParams,
  JobPostingSignal,
  WorkMode,
} from "@/lib/heatmap/types";

export type AggregateResult = {
  postings: JobPostingSignal[];
  sourceMode: "fixture" | "live";
  asOf: string;
  notes: string[];
};

export async function aggregateHeatmapPostings(
  params: HeatmapParams,
): Promise<AggregateResult> {
  const liveEnabled =
    Boolean(process.env.FIRECRAWL_API_KEY) &&
    process.env.HEATMAP_LIVE_FIRECRAWL === "true";

  if (!liveEnabled) {
    return {
      postings: loadFixturePostings(params),
      sourceMode: "fixture",
      asOf: FIXTURE_AS_OF,
      notes: [
        "Fixture snapshots used. Live Firecrawl stays off unless FIRECRAWL_API_KEY is set and HEATMAP_LIVE_FIRECRAWL=true.",
      ],
    };
  }

  try {
    const live = await pullLivePostings(params);
    if (live.length === 0) {
      return {
        postings: loadFixturePostings(params),
        sourceMode: "fixture",
        asOf: FIXTURE_AS_OF,
        notes: ["Live Firecrawl returned no usable listings; fixture fallback applied."],
      };
    }
    return {
      postings: live,
      sourceMode: "live",
      asOf: new Date().toISOString(),
      notes: ["Live public listings pulled via Firecrawl search/map/scrape."],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Firecrawl failed";
    return {
      postings: loadFixturePostings(params),
      sourceMode: "fixture",
      asOf: FIXTURE_AS_OF,
      notes: [`Firecrawl unavailable or rate-limited (${message}); fixture fallback applied.`],
    };
  }
}

async function pullLivePostings(
  params: HeatmapParams,
): Promise<JobPostingSignal[]> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) return [];

  const firecrawl = new Firecrawl({
    apiKey,
    timeoutMs: 25_000,
    maxRetries: 1,
  });

  const query = [
    params.role,
    params.industry,
    params.workMode === "any" ? "" : params.workMode,
    params.company,
    params.ats,
    "job opening",
  ]
    .filter(Boolean)
    .join(" ");

  const search = await firecrawl.search(query, {
    limit: 8,
    sources: ["web"],
    timeout: 20_000,
  });

  const urls = extractSearchUrls(search).slice(0, 6);
  const scraped: JobPostingSignal[] = [];

  for (const url of urls) {
    if (!isPublicHttpUrl(url) || isLinkedInUrl(url)) continue;
    try {
      const mapped = await maybeMapCareerSite(firecrawl, url);
      const targets = mapped.length > 0 ? mapped.slice(0, 3) : [url];
      for (const target of targets) {
        const document = await firecrawl.scrape(target, {
          onlyMainContent: true,
          timeout: 15_000,
          formats: ["markdown"],
        });
        const posting = postingFromScrape({
          url: target,
          markdown: document.markdown ?? "",
          title: document.metadata?.title ?? "",
          params,
        });
        if (posting) scraped.push(posting);
      }
    } catch {
      // Skip individual pages; the caller falls back if the batch is empty.
    }
  }

  return filterPostings(scraped, params);
}

async function maybeMapCareerSite(
  firecrawl: Firecrawl,
  url: string,
): Promise<string[]> {
  try {
    const host = new URL(url).hostname;
    if (!/(greenhouse|lever|ashby|myworkdayjobs|careers)/i.test(host + url)) {
      return [];
    }
    const mapped = await firecrawl.map(url, { limit: 12, sitemap: "include" });
    return (mapped.links ?? [])
      .map((link) => (typeof link === "string" ? link : link.url))
      .filter((link): link is string => Boolean(link) && /job|career|opening/i.test(link));
  } catch {
    return [];
  }
}

function extractSearchUrls(search: unknown): string[] {
  if (!search || typeof search !== "object") return [];
  const record = search as Record<string, unknown>;
  const buckets = [record.web, record.data, record.results];
  const urls: string[] = [];
  for (const bucket of buckets) {
    if (!Array.isArray(bucket)) continue;
    for (const item of bucket) {
      if (item && typeof item === "object" && "url" in item) {
        const url = (item as { url?: unknown }).url;
        if (typeof url === "string") urls.push(url);
      }
    }
  }
  return [...new Set(urls)];
}

function postingFromScrape(input: {
  url: string;
  markdown: string;
  title: string;
  params: HeatmapParams;
}): JobPostingSignal | null {
  const text = `${input.title}\n${input.markdown}`.trim();
  if (text.length < 40) return null;
  const salary = parseSalary(text);
  const workMode = inferWorkMode(text, input.params.workMode);
  const company =
    input.params.company ||
    hostnameToCompany(safeHostname(input.url)) ||
    "Unknown company";
  return {
    id: input.url,
    company,
    title: input.title || input.params.role,
    roleFamily: input.params.role.toLowerCase(),
    industry: input.params.industry.toLowerCase() || "general",
    workMode,
    ats: inferAts(input.url),
    location: workMode === "remote" ? "Remote" : "Unspecified",
    postedAt: inferPostedAt(text),
    lastSeenAt: new Date().toISOString(),
    salaryMin: salary?.min,
    salaryMax: salary?.max,
    applyUrl: input.url,
    sourceUrl: input.url,
    description: text.slice(0, 1200),
    repostCount: /\breposted\b|\bre-posted\b/i.test(text) ? 1 : 0,
    applyStepsEstimate: inferAts(input.url) === "workday" ? 7 : 3,
  };
}

function parseSalary(text: string): { min: number; max: number } | null {
  const match = text.match(
    /\$?\s?(\d{2,3}(?:,\d{3})+|\d{2,3})\s?(k)?\s?[-–to]+\s?\$?\s?(\d{2,3}(?:,\d{3})+|\d{2,3})\s?(k)?/i,
  );
  if (!match) return null;
  const min = normalizeMoney(match[1], Boolean(match[2]));
  const max = normalizeMoney(match[3], Boolean(match[4] || match[2]));
  if (!min || !max) return null;
  return { min, max };
}

function normalizeMoney(raw: string, thousands: boolean): number {
  const numeric = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(numeric)) return 0;
  return thousands || numeric < 1000 ? numeric * 1000 : numeric;
}

function inferWorkMode(text: string, fallback: HeatmapParams["workMode"]): WorkMode {
  if (/\bremote\b/i.test(text)) return "remote";
  if (/\bhybrid\b/i.test(text)) return "hybrid";
  if (/\bonsite\b|\bon-site\b|\bin office\b/i.test(text)) return "onsite";
  return fallback === "any" ? "hybrid" : fallback;
}

function inferAts(url: string): AtsFilter {
  if (/greenhouse/i.test(url)) return "greenhouse";
  if (/lever\.co/i.test(url)) return "lever";
  if (/ashby/i.test(url)) return "ashby";
  return "workday";
}

function inferPostedAt(text: string): string {
  const match = text.match(/posted\s+(\d+)\s+days?\s+ago/i);
  const days = match ? Number(match[1]) : 10;
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function isPublicHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isLinkedInUrl(url: string): boolean {
  try {
    return /(^|\.)linkedin\.com$/i.test(new URL(url).hostname);
  } catch {
    return true;
  }
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function hostnameToCompany(hostname: string): string {
  const segment = hostname.replace(/^www\./, "").split(".")[0] ?? "";
  return segment ? segment.charAt(0).toUpperCase() + segment.slice(1) : "";
}
