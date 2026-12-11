/**
 * Move every actor record to studio.actor.v2 and record approval authority on actor and voice
 * records. Uses the configured library root (STUDIO_LIBRARY_ROOT), like the app.
 *
 *   npx tsx scripts/actors-migrate-v2.ts            dry run: validates everything, writes nothing
 *   npx tsx scripts/actors-migrate-v2.ts --apply    checkpoint first, then write
 *
 * --apply first copies every actor.json and voice.json it will change into
 * <root>/_snapshots/actor-v2-<time>/ (new files only), then writes each record atomically.
 * Every record is validated before anything is written; one failure writes nothing.
 * Repeatable: a v2 actor and an already-classified approval are left as they are.
 * Media files are not touched, moved or deleted. Run it on a copy first, and on the live library
 * only together with the merge of this branch: the running app on master reads v1 only.
 */
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { migrateActor, migrateVoice, type RehabEntry, type VoiceMeasurementInput } from "../src/lib/actors/migrate-v2";
import { actorsRoot, snapshotsRoot, voicesRoot } from "../src/lib/storage/roots";
import { writeJsonAtomic } from "../src/lib/storage/atomic";

const apply = process.argv.includes("--apply");
const EVIDENCE = path.join(__dirname, "..", "docs", "08-checkpoints", "actor-studio-v2");

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

async function dirs(root: string): Promise<string[]> {
  return (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory() && !d.name.startsWith("_")).map((d) => d.name).sort();
}

async function main(): Promise<void> {
  const at = new Date().toISOString();
  const rehab = (await readJson<{ actors: Record<string, RehabEntry> }>(path.join(EVIDENCE, "rehabilitation.json"))).actors;
  const audio = await readJson<{ method: string; voices: Record<string, VoiceMeasurementInput[]> }>(path.join(EVIDENCE, "voice-measurements.json"));
  const writes: Array<{ file: string; value: unknown }> = [];
  const summary = { actors: 0, migrated: 0, alreadyV2: 0, noRehab: [] as string[], retiredCrops: 0, voices: 0, voicesChanged: 0, authority: {} as Record<string, number> };
  const count = (rec: { status?: string; authority?: string } | undefined) => {
    if (!rec || (rec.status !== "approved" && rec.status !== "rejected")) return;
    const k = `${rec.status}:${rec.authority ?? "unrecorded"}`;
    summary.authority[k] = (summary.authority[k] ?? 0) + 1;
  };

  for (const id of await dirs(actorsRoot())) {
    const file = path.join(actorsRoot(), id, "actor.json");
    const raw = await readJson<Record<string, unknown>>(file).catch(() => null);
    if (!raw) continue;
    summary.actors += 1;
    if (raw.schema === "studio.actor.v2") { summary.alreadyV2 += 1; continue; }
    if (!rehab[id]) summary.noRehab.push(id);
    const next = migrateActor(raw, rehab[id], at);
    summary.migrated += 1;
    summary.retiredCrops += next.retired.filter((r) => r.kind === "detail-crop").length;
    count(next.approval);
    for (const r of Object.values(next.angles)) count(r?.approval);
    for (const pack of Object.values(next.packs)) for (const r of Object.values(pack)) count(r.approval);
    count(next.sample?.review);
    writes.push({ file, value: next });
  }

  for (const id of await dirs(voicesRoot())) {
    const file = path.join(voicesRoot(), id, "voice.json");
    const raw = await readJson<Record<string, unknown>>(file).catch(() => null);
    if (!raw) continue;
    summary.voices += 1;
    const next = migrateVoice(raw, audio.voices[id] ?? [], audio.method, at);
    count(next.approval);
    for (const s of next.samples) count(s.approval);
    if (JSON.stringify(next) === JSON.stringify(raw)) continue;
    summary.voicesChanged += 1;
    writes.push({ file, value: next });
  }

  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", root: path.dirname(path.dirname(actorsRoot())), ...summary, writes: writes.length }, null, 1));
  if (!apply || !writes.length) return;

  const checkpoint = path.join(snapshotsRoot(), `actor-v2-${at.replace(/[:.]/g, "-")}`);
  for (const w of writes) {
    const rel = path.relative(path.dirname(path.dirname(actorsRoot())), w.file);
    const dst = path.join(checkpoint, rel);
    await mkdir(path.dirname(dst), { recursive: true });
    await copyFile(w.file, dst);
  }
  console.log(`checkpoint ${checkpoint} (${writes.length} files). Restore by copying them back.`);
  for (const w of writes) await writeJsonAtomic(w.file, w.value);
  console.log(`wrote ${writes.length} records`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
