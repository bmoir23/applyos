import { notFound } from "next/navigation";

import { HeatmapMatrixView } from "@/components/heatmap/heatmap-matrix";
import { getHeatmapSnapshot } from "@/lib/heatmap/store";

export default async function EmbedHeatmapPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const snapshot = await getHeatmapSnapshot(slug);
  if (!snapshot) notFound();
  return (
    <div className="bg-background p-3">
      <HeatmapMatrixView
        matrix={snapshot.matrix}
        theme={snapshot.params.theme}
      />
    </div>
  );
}
