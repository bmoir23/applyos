import "server-only";

import sharp from "sharp";

import { formatDimensions } from "@/lib/heatmap/colors";
import { renderHeatmapSvg } from "@/lib/heatmap/svg";
import type { HeatmapSnapshot } from "@/lib/heatmap/types";

export async function renderHeatmapPng(
  snapshot: HeatmapSnapshot,
): Promise<Buffer> {
  const { width, height } = formatDimensions(snapshot.params.format);
  const svg = renderHeatmapSvg(snapshot);
  return sharp(Buffer.from(svg))
    .resize(width, height, { fit: "fill" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
