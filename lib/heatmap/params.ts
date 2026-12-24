import { z } from "zod";

import { DEFAULT_INDICATORS } from "@/lib/heatmap/constants";
import {
  ATS_FILTERS,
  HEATMAP_FORMATS,
  HEATMAP_THEMES,
  INDICATORS,
  WORK_MODES,
  type HeatmapParams,
  type IndicatorId,
} from "@/lib/heatmap/types";

const indicatorSchema = z.enum(INDICATORS);

export const heatmapParamsSchema = z.object({
  role: z.string().trim().max(80).default("software engineer"),
  industry: z.string().trim().max(80).default("saas"),
  workMode: z.enum([...WORK_MODES, "any"]).default("any"),
  company: z.string().trim().max(80).default(""),
  ats: z.union([z.enum(ATS_FILTERS), z.literal("")]).default(""),
  indicators: z.array(indicatorSchema).min(1).max(INDICATORS.length),
  format: z.enum(HEATMAP_FORMATS).default("landscape"),
  theme: z.enum(HEATMAP_THEMES).default("ink"),
  utmCampaign: z.string().trim().max(80).default(""),
  utmContent: z.string().trim().max(80).default(""),
});

export const DEFAULT_HEATMAP_PARAMS: HeatmapParams = {
  role: "software engineer",
  industry: "saas",
  workMode: "any",
  company: "",
  ats: "",
  indicators: [...DEFAULT_INDICATORS],
  format: "landscape",
  theme: "ink",
  utmCampaign: "",
  utmContent: "",
};

export function parseHeatmapParams(
  input: unknown,
): HeatmapParams {
  const parsed = heatmapParamsSchema.parse(normalizeParamInput(input));
  return {
    ...parsed,
    indicators: uniqueIndicators(parsed.indicators),
  };
}

export function parseHeatmapSearchParams(
  searchParams: URLSearchParams | Record<string, string | string[] | undefined>,
): HeatmapParams {
  const raw =
    searchParams instanceof URLSearchParams
      ? Object.fromEntries(searchParams.entries())
      : searchParams;
  return parseHeatmapParams({
    role: first(raw.role) ?? DEFAULT_HEATMAP_PARAMS.role,
    industry: first(raw.industry) ?? DEFAULT_HEATMAP_PARAMS.industry,
    workMode: first(raw.mode) ?? first(raw.workMode) ?? "any",
    company: first(raw.company) ?? "",
    ats: first(raw.ats) ?? "",
    indicators: parseIndicatorList(first(raw.indicators)),
    format: first(raw.format) ?? "landscape",
    theme: first(raw.theme) ?? "ink",
    utmCampaign: first(raw.utm_campaign) ?? first(raw.utmCampaign) ?? "",
    utmContent: first(raw.utm_content) ?? first(raw.utmContent) ?? "",
  });
}

export function heatmapParamsToSearchParams(
  params: HeatmapParams,
): URLSearchParams {
  const search = new URLSearchParams();
  search.set("role", params.role);
  search.set("industry", params.industry);
  search.set("mode", params.workMode);
  if (params.company) search.set("company", params.company);
  if (params.ats) search.set("ats", params.ats);
  search.set("indicators", params.indicators.join(","));
  search.set("format", params.format);
  search.set("theme", params.theme);
  if (params.utmCampaign) search.set("utm_campaign", params.utmCampaign);
  if (params.utmContent) search.set("utm_content", params.utmContent);
  return search;
}

export function heatmapQuerySignature(params: HeatmapParams): string {
  return [
    params.role.toLowerCase(),
    params.industry.toLowerCase(),
    params.workMode,
    params.company.toLowerCase(),
    params.ats,
    [...params.indicators].sort().join(","),
    params.format,
    params.theme,
  ].join("|");
}

export function buildHeatmapSharePath(params: HeatmapParams): string {
  return `/heatmap?${heatmapParamsToSearchParams(params).toString()}`;
}

export function buildPublicHeatmapUrl(
  slug: string,
  params: HeatmapParams,
  origin = "https://applyos.me",
): string {
  const url = new URL(`/h/${slug}`, origin);
  url.searchParams.set("utm_source", "linkedin");
  url.searchParams.set("utm_medium", "heatmap");
  if (params.utmCampaign) {
    url.searchParams.set("utm_campaign", params.utmCampaign);
  }
  if (params.utmContent) {
    url.searchParams.set("utm_content", params.utmContent);
  }
  return url.toString();
}

function normalizeParamInput(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const record = input as Record<string, unknown>;
  return {
    ...DEFAULT_HEATMAP_PARAMS,
    ...record,
    indicators: Array.isArray(record.indicators)
      ? record.indicators
      : typeof record.indicators === "string"
        ? parseIndicatorList(record.indicators)
        : DEFAULT_HEATMAP_PARAMS.indicators,
  };
}

function parseIndicatorList(value: string | undefined): IndicatorId[] {
  if (!value) return [...DEFAULT_INDICATORS];
  const allowed = new Set<string>(INDICATORS);
  const parsed = value
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is IndicatorId => allowed.has(part));
  return parsed.length > 0 ? uniqueIndicators(parsed) : [...DEFAULT_INDICATORS];
}

function uniqueIndicators(indicators: IndicatorId[]): IndicatorId[] {
  const selected = new Set(indicators);
  return INDICATORS.filter((indicator) => selected.has(indicator));
}

function first(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}
