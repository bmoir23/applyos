import { NextResponse } from "next/server";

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
  return NextResponse.json({ snapshot });
}
