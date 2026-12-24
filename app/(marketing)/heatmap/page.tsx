import type { Metadata } from "next";

import { HeatmapGenerator } from "@/components/heatmap/heatmap-generator";
import { parseHeatmapSearchParams } from "@/lib/heatmap/params";

export const metadata: Metadata = {
  title: "Hiring Signal Heatmap",
  description:
    "Generate a shareable ApplyOS hiring-signal heatmap from public job listings.",
};

export default async function HeatmapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseHeatmapSearchParams(await searchParams);
  return <HeatmapGenerator initialParams={params} />;
}
