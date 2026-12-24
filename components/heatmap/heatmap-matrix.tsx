"use client";

import { INDICATOR_META } from "@/lib/heatmap/constants";
import { heatColor, THEME_PALETTES } from "@/lib/heatmap/colors";
import type { HeatmapCell, HeatmapMatrix, HeatmapTheme } from "@/lib/heatmap/types";

export function HeatmapMatrixView({
  matrix,
  theme,
}: {
  matrix: HeatmapMatrix;
  theme: HeatmapTheme;
}) {
  const palette = THEME_PALETTES[theme];

  if (matrix.insufficient) {
    return (
      <div
        className="rounded-xl border px-6 py-16 text-center"
        style={{
          background: palette.background,
          color: palette.foreground,
          borderColor: palette.cellBorder,
        }}
      >
        <p className="text-xl font-semibold">{matrix.insufficientMessage}</p>
        <p className="mt-2 text-sm" style={{ color: palette.muted }}>
          Matched listings: n={matrix.totalN}. Broaden role, industry, or work
          mode.
        </p>
      </div>
    );
  }

  const hasCadence = matrix.columnMeta.some(
    (column) => column.id === "posting_cadence",
  );
  const minWidth =
    168 +
    matrix.columnMeta.reduce(
      (width, column) =>
        width + (column.id === "posting_cadence" ? 132 : 108),
      0,
    );

  return (
    <div
      className="overflow-x-auto rounded-xl border p-4"
      style={{
        background: palette.background,
        color: palette.foreground,
        borderColor: palette.cellBorder,
        backgroundImage: `linear-gradient(${palette.grid} 1px, transparent 1px), linear-gradient(90deg, ${palette.grid} 1px, transparent 1px)`,
        backgroundSize: "32px 32px",
      }}
    >
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold tracking-wide uppercase"
            style={{ color: palette.brand }}
          >
            applyos.me
          </p>
          <h2 className="text-2xl font-semibold">Hiring Signal Heatmap</h2>
          <p className="text-sm" style={{ color: palette.muted }}>
            Signal Estimates · n={matrix.totalN} · not ATS telemetry
          </p>
        </div>
        <Legend theme={theme} />
      </div>
      <table
        className="w-full border-separate border-spacing-1 text-sm"
        style={{ minWidth }}
      >
        <thead>
          <tr>
            <th className="min-w-40 px-2 py-2 text-left font-medium whitespace-nowrap">
              Company
            </th>
            {matrix.columnMeta.map((column) => (
              <th
                key={column.id}
                className={`${
                  column.id === "posting_cadence" ? "min-w-[8rem]" : "min-w-[6.5rem]"
                } px-1 py-2 text-center font-medium whitespace-nowrap`}
                title={column.description}
              >
                {INDICATOR_META[column.id].shortLabel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => (
            <tr key={row.key}>
              <th className="min-w-40 px-2 py-2 text-left align-middle font-medium whitespace-nowrap">
                {row.label}
                <span
                  className="ml-2 text-xs font-normal"
                  style={{ color: palette.muted }}
                >
                  n={row.n}
                </span>
              </th>
              {row.cells.map((cell) => {
                const meta = INDICATOR_META[cell.indicator];
                return (
                  <td key={cell.indicator} className="p-0 align-middle">
                    <div
                      className={`flex ${
                        hasCadence ? "min-h-[8.5rem]" : "min-h-[4.75rem]"
                      } flex-col items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-center`}
                      style={{
                        background: heatColor(
                          cell.score,
                          meta.higherIsWorse,
                          theme,
                        ),
                      }}
                      title={`${meta.label}: ${cell.raw ?? "—"} · n=${cell.n} · ${cell.confidence}. ${cell.caveat}`}
                    >
                      <CellValue cell={cell} muted={palette.muted} />
                      <div
                        className="text-[11px] leading-none whitespace-nowrap"
                        style={{
                          color: cell.lowSample ? palette.warn : palette.muted,
                        }}
                      >
                        n={cell.n}
                      </div>
                      {cell.lowSample ? (
                        <div
                          className="text-[10px] leading-none whitespace-nowrap"
                          style={{ color: palette.warn }}
                        >
                          low sample
                        </div>
                      ) : null}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs" style={{ color: palette.muted }}>
        {matrix.disclaimer}
      </p>
    </div>
  );
}

function CellValue({ cell, muted }: { cell: HeatmapCell; muted: string }) {
  if (cell.indicator === "posting_cadence" && cell.activity) {
    const max = Math.max(...cell.activity.buckets.map((bucket) => bucket.value), 1);
    return (
      <div className="flex w-full flex-col items-center gap-2">
        <div className="flex h-9 items-end justify-center gap-0.5">
          {cell.activity.buckets.map((bucket) => (
            <div
              key={bucket.label}
              className="flex w-2 flex-col items-center justify-end"
              title={`${bucket.label}: ${bucket.value}`}
            >
              <div
                className="w-full rounded-sm bg-current opacity-80"
                style={{ height: `${Math.max(3, (bucket.value / max) * 32)}px` }}
              />
            </div>
          ))}
        </div>
        <div
          className="text-[10px] leading-none tracking-wide whitespace-nowrap"
          style={{ color: muted }}
        >
          {cell.activity.buckets.map((bucket) => bucket.label[0]).join(" ")}
        </div>
        <div className="text-xs font-semibold leading-none whitespace-nowrap">
          Peak {cell.activity.peakLabel}
        </div>
      </div>
    );
  }

  return (
    <div className="font-semibold leading-tight">
      {formatCell(cell.raw, cell.indicator)}
    </div>
  );
}

function Legend({ theme }: { theme: HeatmapTheme }) {
  const palette = THEME_PALETTES[theme];
  return (
    <div className="flex items-center gap-2 text-xs" style={{ color: palette.muted }}>
      <span>Lower concern</span>
      <span className="h-3 w-8 rounded" style={{ background: palette.low }} />
      <span className="h-3 w-8 rounded" style={{ background: palette.mid }} />
      <span className="h-3 w-8 rounded" style={{ background: palette.high }} />
      <span>Higher concern</span>
    </div>
  );
}

function formatCell(
  raw: number | null,
  indicator: HeatmapMatrix["indicators"][number],
): string {
  if (raw == null) return "—";
  const unit = INDICATOR_META[indicator].unit;
  if (unit === "%") return `${Math.round(raw)}%`;
  if (unit === "days") return `${raw}d`;
  return String(raw);
}
