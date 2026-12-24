import { INDICATOR_META } from "@/lib/heatmap/constants";
import { formatDimensions, heatColor, THEME_PALETTES } from "@/lib/heatmap/colors";
import { buildPublicHeatmapUrl } from "@/lib/heatmap/params";
import type { HeatmapCell, HeatmapSnapshot } from "@/lib/heatmap/types";

export function renderHeatmapSvg(snapshot: HeatmapSnapshot): string {
  const { width, height } = formatDimensions(snapshot.params.format);
  const palette = THEME_PALETTES[snapshot.params.theme];
  const pad = snapshot.params.format === "portrait" ? 48 : 36;
  const headerH = snapshot.params.format === "portrait" ? 168 : 118;
  const share = buildPublicHeatmapUrl(snapshot.slug, snapshot.params);
  const shareLines = wrapFooterUrl(share, snapshot.params.format === "portrait" ? 62 : 92);
  const footerH = 56 + shareLines.length * 16;
  const rows = snapshot.matrix.rows;
  const cols = snapshot.matrix.indicators;
  const tableTop = headerH;
  const tableHeight = height - headerH - footerH;
  const labelW = snapshot.params.format === "portrait" ? 188 : 168;
  const colW = cols.length
    ? (width - pad * 2 - labelW) / cols.length
    : width - pad * 2;
  const rowH = rows.length ? (tableHeight - 36) / rows.length : 48;

  const cells = rows
    .map((row, rowIndex) => {
      const y = tableTop + 36 + rowIndex * rowH;
      const rowLabel = `<text x="${pad}" y="${y + rowH / 2 + 5}" fill="${palette.foreground}" font-size="15" font-family="DejaVu Sans, sans-serif">${escapeXml(row.label)}</text>`;
      const cellRects = row.cells
        .map((cell, colIndex) => {
          const x = pad + labelW + colIndex * colW;
          const meta = INDICATOR_META[cell.indicator];
          const fill = heatColor(cell.score, meta.higherIsWorse, snapshot.params.theme);
          return `
            <rect x="${x + 4}" y="${y + 4}" width="${colW - 8}" height="${rowH - 8}" rx="8" fill="${fill}" stroke="${palette.cellBorder}" />
            ${renderSvgCell(cell, x, y, colW, rowH, palette.foreground, palette.muted, palette.warn)}
          `;
        })
        .join("");
      return `${rowLabel}${cellRects}`;
    })
    .join("");

  const headers = cols
    .map((indicator, index) => {
      const x = pad + labelW + index * colW + colW / 2;
      return `<text x="${x}" y="${tableTop + 22}" text-anchor="middle" fill="${palette.muted}" font-size="12" font-family="DejaVu Sans, sans-serif">${escapeXml(INDICATOR_META[indicator].shortLabel)}</text>`;
    })
    .join("");

  const empty = snapshot.matrix.insufficient
    ? `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="${palette.warn}" font-size="28" font-family="DejaVu Sans, sans-serif">Insufficient sample size—broaden filters</text>`
    : "";

  const subtitle = `${snapshot.params.role} · ${snapshot.params.industry} · ${snapshot.params.workMode} · n=${snapshot.matrix.totalN}`;
  const shareText = shareLines
    .map(
      (line, index) =>
        `<text x="${pad}" y="${height - 18 - (shareLines.length - 1 - index) * 16}" fill="${palette.brand}" font-size="11" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${palette.background}" />
  ${watermark(width, height, palette.grid)}
  <text x="${pad}" y="${pad + 8}" fill="${palette.brand}" font-size="18" font-family="DejaVu Sans, sans-serif" font-weight="700">applyos.me</text>
  <text x="${pad}" y="${pad + 42}" fill="${palette.foreground}" font-size="${snapshot.params.format === "portrait" ? 34 : 28}" font-family="DejaVu Sans, sans-serif" font-weight="700">Hiring Signal Heatmap</text>
  <text x="${pad}" y="${pad + 70}" fill="${palette.muted}" font-size="16" font-family="DejaVu Sans, sans-serif">${escapeXml(subtitle)}</text>
  <text x="${width - pad}" y="${pad + 8}" text-anchor="end" fill="${palette.muted}" font-size="12" font-family="DejaVu Sans, sans-serif">Signal Estimates · not ATS telemetry</text>
  ${headers}
  ${cells}
  ${empty}
  <text x="${pad}" y="${height - 18 - shareLines.length * 16}" fill="${palette.muted}" font-size="12" font-family="DejaVu Sans, sans-serif">Public listing heuristics · sample size labeled on every cell · ApplyOS methodology</text>
  ${shareText}
</svg>`;
}

function renderSvgCell(
  cell: HeatmapCell,
  x: number,
  y: number,
  colW: number,
  rowH: number,
  foreground: string,
  muted: string,
  warn: string,
): string {
  const nColor = cell.lowSample ? warn : muted;
  const nLabel = cell.lowSample ? `n=${cell.n} low` : `n=${cell.n}`;
  if (cell.indicator === "posting_cadence" && cell.activity) {
    const max = Math.max(...cell.activity.buckets.map((bucket) => bucket.value), 1);
    const innerTop = y + 10;
    const innerBottom = y + rowH - 10;
    const labelBlock = cell.lowSample ? 40 : 28;
    const barBand = Math.max(16, Math.min(26, innerBottom - innerTop - labelBlock - 8));
    const barBottom = innerTop + barBand;
    const barW = Math.max(3, (colW - 28) / 7 - 2);
    const bars = cell.activity.buckets
      .map((bucket, index) => {
        const barH = Math.max(3, (bucket.value / max) * barBand);
        const bx = x + 14 + index * (barW + 2);
        const by = barBottom - barH;
        return `<rect x="${bx}" y="${by}" width="${barW}" height="${barH}" rx="1" fill="${foreground}" opacity="0.85" />`;
      })
      .join("");
    const peakY = barBottom + 16;
    const nY = peakY + 14;
    const lowSampleText = cell.lowSample
      ? `<text x="${x + colW / 2}" y="${nY + 12}" text-anchor="middle" fill="${warn}" font-size="10" font-family="DejaVu Sans, sans-serif">low sample</text>`
      : "";
    return `
      ${bars}
      <text x="${x + colW / 2}" y="${peakY}" text-anchor="middle" fill="${foreground}" font-size="11" font-family="DejaVu Sans, sans-serif">Peak ${escapeXml(cell.activity.peakLabel)}</text>
      <text x="${x + colW / 2}" y="${nY}" text-anchor="middle" fill="${nColor}" font-size="10" font-family="DejaVu Sans, sans-serif">n=${cell.n}</text>
      ${lowSampleText}
    `;
  }

  const value = cell.raw == null ? "—" : formatCellValue(cell.raw, cell.indicator);
  return `
    <text x="${x + colW / 2}" y="${y + rowH / 2 - 2}" text-anchor="middle" fill="${foreground}" font-size="16" font-family="DejaVu Sans, sans-serif">${escapeXml(value)}</text>
    <text x="${x + colW / 2}" y="${y + rowH / 2 + 16}" text-anchor="middle" fill="${nColor}" font-size="11" font-family="DejaVu Sans, sans-serif">${escapeXml(nLabel)}</text>
  `;
}

function watermark(width: number, height: number, stroke: string): string {
  const lines: string[] = [];
  for (let x = 0; x <= width; x += 48) {
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${stroke}" />`);
  }
  for (let y = 0; y <= height; y += 48) {
    lines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${stroke}" />`);
  }
  return lines.join("");
}

function formatCellValue(
  raw: number,
  indicator: HeatmapSnapshot["matrix"]["indicators"][number],
): string {
  const unit = INDICATOR_META[indicator].unit;
  if (unit === "%") return `${Math.round(raw)}%`;
  if (unit === "days") return `${raw}d`;
  return String(raw);
}

export function wrapFooterUrl(value: string, maxChars: number): string[] {
  if (value.length <= maxChars) return [value];
  const lines: string[] = [];
  let remaining = value;
  while (remaining.length > maxChars) {
    let splitAt = remaining.lastIndexOf("&", maxChars);
    if (splitAt < Math.floor(maxChars / 2)) {
      splitAt = remaining.lastIndexOf("/", maxChars);
    }
    if (splitAt < Math.floor(maxChars / 2)) splitAt = maxChars;
    lines.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt);
  }
  if (remaining) lines.push(remaining);
  return lines;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
