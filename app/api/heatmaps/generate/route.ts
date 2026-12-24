import { NextResponse } from "next/server";

import { generateHeatmapSnapshot } from "@/lib/heatmap/generate";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";
    const result = await generateHeatmapSnapshot({
      params: body,
      rateLimitKey: ip,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(result.retryAfterSec) },
        },
      );
    }
    return NextResponse.json({
      snapshot: result.snapshot,
      cached: result.cached,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to generate heatmap";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
