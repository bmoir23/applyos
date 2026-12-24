import { NextResponse } from "next/server";

import { renderHeatmapPng } from "@/lib/heatmap/png";
import { getHeatmapSnapshot } from "@/lib/heatmap/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const snapshot = await getHeatmapSnapshot(id);
  if (!snapshot) {
    return NextResponse.json({ error: "Heatmap not found" }, { status: 404 });
  }

  const png = await renderHeatmapPng(snapshot);
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=300",
      "Content-Disposition": `inline; filename="applyos-heatmap-${snapshot.slug}.png"`,
    },
  });
}
