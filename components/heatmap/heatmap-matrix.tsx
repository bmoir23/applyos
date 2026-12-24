"use client";

import { INDICATOR_META } from "@/lib/heatmap/constants";
import { heatColor, THEME_PALETTES } from "@/lib/heatmap/colors";
import type { HeatmapMatrix, HeatmapTheme } from "@/lib/heatmap/types";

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
      <table className="w-full min-w-[720px] border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th className="px-2 py-2 text-left font-medium">Company</th>
            {matrix.columnMeta.map((column) => (
              <th
                key={column.id}
                className="px-2 py-2 text-center font-medium"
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
              <th className="px-2 py-2 text-left font-medium">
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
                  <td key={cell.indicator} className="p-0">
                    <div
                      className="rounded-lg px-2 py-3 text-center"
                      style={{
                        background: heatColor(
                          cell.score,
                          meta.higherIsWorse,
                          theme,
                        ),
                      }}
                      title={`${meta.label}: ${cell.raw ?? "—"} · n=${cell.n} · ${cell.confidence}. ${cell.caveat}`}
                    >
                      <div className="font-semibold">
                        {formatCell(cell.raw, cell.indicator)}
                      </div>
                      <div
                        className="text-[11px]"
                        style={{
                          color: cell.lowSample ? palette.warn : palette.muted,
                        }}
                      >
                        n={cell.n}
                        {cell.lowSample ? " · low sample" : ""}
                      </div>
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
