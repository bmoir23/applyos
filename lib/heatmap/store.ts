import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { neon } from "@neondatabase/serverless";

import type {
  HeatmapMatrix,
  HeatmapParams,
  HeatmapSnapshot,
  HeatmapTakeaways,
} from "@/lib/heatmap/types";

const memoryStore = new Map<string, HeatmapSnapshot>();

export async function saveHeatmapSnapshot(
  snapshot: HeatmapSnapshot,
): Promise<HeatmapSnapshot> {
  memoryStore.set(snapshot.id, snapshot);
  memoryStore.set(snapshot.slug, snapshot);

  const persisted = await trySavePostgres(snapshot);
  if (!persisted) {
    await saveFileSnapshot(snapshot);
  }
  return snapshot;
}

export async function getHeatmapSnapshot(
  idOrSlug: string,
): Promise<HeatmapSnapshot | null> {
  const cached = memoryStore.get(idOrSlug);
  if (cached) return cached;

  const fromDb = await tryReadPostgres(idOrSlug);
  if (fromDb) {
    memoryStore.set(fromDb.id, fromDb);
    memoryStore.set(fromDb.slug, fromDb);
    return fromDb;
  }

  const fromFile = await readFileSnapshot(idOrSlug);
  if (fromFile) {
    memoryStore.set(fromFile.id, fromFile);
    memoryStore.set(fromFile.slug, fromFile);
    return fromFile;
  }
  return null;
}

function postgresUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  if (raw.startsWith("postgres://") || raw.startsWith("postgresql://")) {
    return raw;
  }
  return null;
}

async function trySavePostgres(snapshot: HeatmapSnapshot): Promise<boolean> {
  const url = postgresUrl();
  if (!url) return false;
  try {
    const sql = neon(url);
    await sql`
      insert into heatmap_snapshots (id, slug, params_json, matrix_json, takeaways_json, created_at)
      values (
        ${snapshot.id}::uuid,
        ${snapshot.slug},
        ${JSON.stringify(snapshot.params)}::jsonb,
        ${JSON.stringify(snapshot.matrix)}::jsonb,
        ${JSON.stringify(snapshot.takeaways)}::jsonb,
        ${snapshot.createdAt}::timestamptz
      )
      on conflict (slug) do update set
        params_json = excluded.params_json,
        matrix_json = excluded.matrix_json,
        takeaways_json = excluded.takeaways_json
    `;
    return true;
  } catch {
    return false;
  }
}

async function tryReadPostgres(
  idOrSlug: string,
): Promise<HeatmapSnapshot | null> {
  const url = postgresUrl();
  if (!url) return null;
  try {
    const sql = neon(url);
    const rows = await sql`
      select id, slug, params_json, matrix_json, takeaways_json, created_at
      from heatmap_snapshots
      where slug = ${idOrSlug} or id::text = ${idOrSlug}
      limit 1
    `;
    const row = rows[0] as
      | {
          id: string;
          slug: string;
          params_json: HeatmapParams;
          matrix_json: HeatmapMatrix;
          takeaways_json: HeatmapTakeaways;
          created_at: string | Date;
        }
      | undefined;
    if (!row) return null;
    return {
      id: row.id,
      slug: row.slug,
      params: row.params_json,
      matrix: row.matrix_json,
      takeaways: row.takeaways_json,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : new Date(row.created_at).toISOString(),
    };
  } catch {
    return null;
  }
}

function dataDir(): string {
  return process.env.HEATMAP_DATA_DIR || path.join(process.cwd(), ".data", "heatmaps");
}

async function saveFileSnapshot(snapshot: HeatmapSnapshot): Promise<void> {
  const dir = dataDir();
  await mkdir(dir, { recursive: true });
  const payload = JSON.stringify(snapshot, null, 2);
  await writeFile(path.join(dir, `${snapshot.id}.json`), payload, "utf8");
  await writeFile(path.join(dir, `${snapshot.slug}.json`), payload, "utf8");
}

async function readFileSnapshot(
  idOrSlug: string,
): Promise<HeatmapSnapshot | null> {
  try {
    const raw = await readFile(path.join(dataDir(), `${idOrSlug}.json`), "utf8");
    return JSON.parse(raw) as HeatmapSnapshot;
  } catch {
    return null;
  }
}
