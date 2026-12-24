"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { HeatmapMatrixView } from "@/components/heatmap/heatmap-matrix";
import { ShareKit } from "@/components/heatmap/share-kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INDICATOR_META } from "@/lib/heatmap/constants";
import {
  DEFAULT_HEATMAP_PARAMS,
  heatmapParamsToSearchParams,
} from "@/lib/heatmap/params";
import {
  ATS_FILTERS,
  HEATMAP_FORMATS,
  HEATMAP_THEMES,
  INDICATORS,
  WORK_MODES,
  type HeatmapParams,
  type HeatmapSnapshot,
  type IndicatorId,
} from "@/lib/heatmap/types";

export function HeatmapGenerator({
  initialParams,
}: {
  initialParams: HeatmapParams;
}) {
  const router = useRouter();
  const [params, setParams] = useState<HeatmapParams>(initialParams);
  const [snapshot, setSnapshot] = useState<HeatmapSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const queryPreview = useMemo(
    () => `/heatmap?${heatmapParamsToSearchParams(params).toString()}`,
    [params],
  );

  function update<K extends keyof HeatmapParams>(key: K, value: HeatmapParams[K]) {
    setParams((current) => ({ ...current, [key]: value }));
  }

  function toggleIndicator(indicator: IndicatorId, checked: boolean) {
    setParams((current) => {
      const selected = new Set(
        checked
          ? [...current.indicators, indicator]
          : current.indicators.filter((item) => item !== indicator),
      );
      const next = INDICATORS.filter((item) => selected.has(item));
      return {
        ...current,
        indicators: next.length > 0 ? next : current.indicators,
      };
    });
  }

  async function generate() {
    setPending(true);
    setError(null);
    router.replace(queryPreview);
    try {
      const response = await fetch("/api/heatmaps/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const payload = (await response.json()) as {
        snapshot?: HeatmapSnapshot;
        error?: string;
      };
      if (!response.ok || !payload.snapshot) {
        throw new Error(payload.error || "Unable to generate heatmap");
      }
      setSnapshot(payload.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate heatmap");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 md:px-10">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          applyos.me · organic LinkedIn tool
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Hiring Signal Heatmap Generator
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Build a shareable company-by-signal matrix from public listings.
          Every cell is a labeled Signal Estimate with sample size, confidence,
          and caveats.
        </p>
      </div>

      <section className="grid gap-6 rounded-xl border p-5 md:grid-cols-2">
        <div className="grid gap-4">
          <Field label="Role query">
            <Input
              value={params.role}
              onChange={(event) => update("role", event.target.value)}
            />
          </Field>
          <Field label="Industry / tag">
            <Input
              value={params.industry}
              onChange={(event) => update("industry", event.target.value)}
            />
          </Field>
          <Field label="Work mode">
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              value={params.workMode}
              onChange={(event) =>
                update("workMode", event.target.value as HeatmapParams["workMode"])
              }
            >
              <option value="any">Any</option>
              {WORK_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Company filter (optional)">
            <Input
              value={params.company}
              onChange={(event) => update("company", event.target.value)}
              placeholder="e.g. Northline"
            />
          </Field>
          <Field label="ATS filter (optional)">
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              value={params.ats}
              onChange={(event) =>
                update("ats", event.target.value as HeatmapParams["ats"])
              }
            >
              <option value="">Any ATS</option>
              {ATS_FILTERS.map((ats) => (
                <option key={ats} value={ats}>
                  {ats}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-4">
          <div>
            <Label>Indicators</Label>
            <div className="mt-2 grid gap-2">
              {INDICATORS.map((indicator) => (
                <label key={indicator} className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={params.indicators.includes(indicator)}
                    onCheckedChange={(checked) =>
                      toggleIndicator(indicator, checked === true)
                    }
                  />
                  <span>
                    <span className="font-medium">
                      {INDICATOR_META[indicator].label}
                    </span>
                    <span className="block text-muted-foreground">
                      {INDICATOR_META[indicator].description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <Field label="Format">
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              value={params.format}
              onChange={(event) =>
                update("format", event.target.value as HeatmapParams["format"])
              }
            >
              {HEATMAP_FORMATS.map((format) => (
                <option key={format} value={format}>
                  {format === "landscape"
                    ? "LinkedIn Landscape 1200×627"
                    : "Portrait 1080×1350"}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Color theme">
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
              value={params.theme}
              onChange={(event) =>
                update("theme", event.target.value as HeatmapParams["theme"])
              }
            >
              {HEATMAP_THEMES.map((theme) => (
                <option key={theme} value={theme}>
                  {theme}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="utm_campaign">
              <Input
                value={params.utmCampaign}
                onChange={(event) => update("utmCampaign", event.target.value)}
              />
            </Field>
            <Field label="utm_content">
              <Input
                value={params.utmContent}
                onChange={(event) => update("utmContent", event.target.value)}
              />
            </Field>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button onClick={generate} disabled={pending}>
            {pending ? "Generating…" : "Generate heatmap"}
          </Button>
          <Button
            variant="outline"
            onClick={() => setParams(DEFAULT_HEATMAP_PARAMS)}
          >
            Reset
          </Button>
          <p className="text-xs text-muted-foreground">{queryPreview}</p>
        </div>
      </section>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {snapshot ? (
        <section className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              nativeButton={false}
              render={<a href={`/h/${snapshot.slug}`} />}
            >
              Open public page
            </Button>
            <ShareKit snapshot={snapshot} />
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
          <p className="text-xs text-muted-foreground">
            {snapshot.matrix.methodology}
          </p>
        </section>
      ) : null}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
