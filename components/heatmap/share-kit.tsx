"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { buildPublicHeatmapUrl } from "@/lib/heatmap/params";
import type { HeatmapSnapshot } from "@/lib/heatmap/types";

export function ShareKit({ snapshot }: { snapshot: HeatmapSnapshot }) {
  const [copied, setCopied] = useState<string | null>(null);
  const origin =
    typeof window === "undefined" ? "https://applyos.me" : window.location.origin;
  const shareUrl = buildPublicHeatmapUrl(snapshot.slug, snapshot.params, origin);
  const pngUrl = `/api/heatmaps/${snapshot.id}/png`;
  const embed = `<iframe src="${origin}/embed/h/${snapshot.slug}" width="640" height="360" title="ApplyOS hiring signal heatmap" loading="lazy"></iframe>`;
  const badge = `<a href="${shareUrl}"><img src="${origin}${pngUrl}" alt="ApplyOS hiring signal heatmap" width="600" /></a>`;

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    window.setTimeout(() => setCopied(null), 1600);
  }

  return (
    <Sheet>
      <SheetTrigger render={<Button />}>Share kit</SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Share kit</SheetTitle>
          <SheetDescription>
            Download the LinkedIn PNG, copy the public URL, or embed a badge
            that points back to applyos.me.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 px-4 pb-6">
          <Button
            nativeButton={false}
            render={<a href={pngUrl} download />}
          >
            Download PNG
          </Button>
          <Button
            variant="outline"
            onClick={() => copy("url", shareUrl)}
          >
            {copied === "url" ? "Copied URL" : "Copy shareable URL"}
          </Button>
          <Button
            variant="outline"
            onClick={() => copy("caption", snapshot.takeaways.linkedinDraft)}
          >
            {copied === "caption" ? "Copied caption" : "Copy LinkedIn caption"}
          </Button>
          <Button
            variant="outline"
            onClick={() => copy("embed", embed)}
          >
            {copied === "embed" ? "Copied embed" : "Copy iframe snippet"}
          </Button>
          <Button
            variant="outline"
            onClick={() => copy("badge", badge)}
          >
            {copied === "badge" ? "Copied badge" : "Copy badge snippet"}
          </Button>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap break-words">
            {snapshot.takeaways.linkedinDraft}
          </pre>
        </div>
      </SheetContent>
    </Sheet>
  );
}
