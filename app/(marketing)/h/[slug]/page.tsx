import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HeatmapLanding } from "@/components/heatmap/heatmap-landing";
import { getHeatmapSnapshot } from "@/lib/heatmap/store";

export const metadata: Metadata = {
  title: "Hiring Signal Heatmap",
};

export default async function PublicHeatmapPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const snapshot = await getHeatmapSnapshot(slug);
  if (!snapshot) notFound();
  return <HeatmapLanding snapshot={snapshot} />;
}
