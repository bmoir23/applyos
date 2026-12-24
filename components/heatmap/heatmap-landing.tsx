import Link from "next/link";

import { HeatmapMatrixView } from "@/components/heatmap/heatmap-matrix";
import { ShareKit } from "@/components/heatmap/share-kit";
import { Button } from "@/components/ui/button";
import { buildHeatmapSharePath } from "@/lib/heatmap/params";
import type { HeatmapSnapshot } from "@/lib/heatmap/types";

export function HeatmapLanding({ snapshot }: { snapshot: HeatmapSnapshot }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10 md:px-10">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          applyos.me
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {snapshot.params.role} · {snapshot.params.industry}
        </h1>
        <p className="text-muted-foreground">
          Public hiring-signal snapshot · {snapshot.params.workMode} · n=
          {snapshot.matrix.totalN}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ShareKit snapshot={snapshot} />
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={buildHeatmapSharePath(snapshot.params)} />}
        >
          Rebuild this heatmap
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/" />}
        >
          Open ApplyOS
        </Button>
      </div>
      <ul className="grid gap-2 text-sm">
        {snapshot.takeaways.headlines.map((headline) => (
          <li key={headline}>{headline}</li>
        ))}
      </ul>
      <HeatmapMatrixView
        matrix={snapshot.matrix}
        theme={snapshot.params.theme}
      />
      <section className="rounded-xl border p-4">
        <h2 className="font-medium">LinkedIn draft</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
          {snapshot.takeaways.linkedinDraft}
        </p>
      </section>
      <p className="text-xs text-muted-foreground">{snapshot.matrix.methodology}</p>
      <p className="text-xs text-muted-foreground">{snapshot.matrix.disclaimer}</p>
    </div>
  );
}
