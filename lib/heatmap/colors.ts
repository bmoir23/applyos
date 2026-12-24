import type { HeatmapTheme } from "@/lib/heatmap/types";

export type ThemePalette = {
  background: string;
  foreground: string;
  muted: string;
  grid: string;
  cellBorder: string;
  low: string;
  mid: string;
  high: string;
  warn: string;
  brand: string;
};

export const THEME_PALETTES: Record<HeatmapTheme, ThemePalette> = {
  ink: {
    background: "#0b1220",
    foreground: "#f8fafc",
    muted: "#94a3b8",
    grid: "rgba(148,163,184,0.12)",
    cellBorder: "#1e293b",
    low: "#14532d",
    mid: "#a16207",
    high: "#9f1239",
    warn: "#fbbf24",
    brand: "#38bdf8",
  },
  paper: {
    background: "#f8fafc",
    foreground: "#0f172a",
    muted: "#475569",
    grid: "rgba(15,23,42,0.08)",
    cellBorder: "#e2e8f0",
    low: "#bbf7d0",
    mid: "#fde68a",
    high: "#fecdd3",
    warn: "#b45309",
    brand: "#0369a1",
  },
  signal: {
    background: "#042f2e",
    foreground: "#ecfeff",
    muted: "#99f6e4",
    grid: "rgba(45,212,191,0.14)",
    cellBorder: "#115e59",
    low: "#0f766e",
    mid: "#ca8a04",
    high: "#be123c",
    warn: "#fde68a",
    brand: "#5eead4",
  },
};

export function heatColor(
  score: number | null,
  higherIsWorse: boolean,
  theme: HeatmapTheme,
): string {
  const palette = THEME_PALETTES[theme];
  if (score == null) return palette.cellBorder;
  const intensity = higherIsWorse ? score : 100 - score;
  if (intensity < 34) return palette.low;
  if (intensity < 67) return palette.mid;
  return palette.high;
}

export function formatDimensions(format: "landscape" | "portrait"): {
  width: number;
  height: number;
} {
  return format === "portrait"
    ? { width: 1080, height: 1350 }
    : { width: 1200, height: 627 };
}
