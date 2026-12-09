/**
 * After the expression run releases the GPU: crop existing angles, copy only
 * facts the text already states, finish any missing identity tiles, then the
 * new location masters. It does not generate a wardrobe for every actor.
 * New pictures stay pending review. Approved plates are not replaced.
 *
 *   npx tsx scripts/wardrobe-after.ts
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { extractDetailCrops } from "@/lib/actors/detail-crops";
import { generatePackTile, packTileCurrent } from "@/lib/actors/generate-pack";
import { CROP_DETAIL_IDS, EXPRESSION_IDS, GENERATED_DETAIL_IDS, INTERACTION_IDS, PERFORMANCE_IDS, type PackName } from "@/lib/actors/packs";
import { applyRecordedProfile } from "@/lib/actors/profile-facts";
import { listActors, readActor } from "@/lib/actors/store";
import { generateLocationMaster, LOCATION_MASTERS, regenerateRejectedMaster } from "@/lib/library/continue";
import { holdGpu } from "@/lib/projects/gpu-lock";

const HOT_C = 88;
const logDir = path.join(os.tmpdir(), "studio-enrich");
const logFile = path.join(logDir, "wardrobe-after.log");
const lockFile = path.join(os.tmpdir(), "mm-decision", "gpu.lock");

function note(line: string) {
  const row = `${new Date().toISOString()} ${line}`;
  console.log(row);
  appendFileSync(logFile, row + "\n");
}

function gpuTemp(): number {
  try {
    const out = execFileSync("nvidia-smi", ["--query-gpu=temperature.gpu", "--format=csv,noheader"], { encoding: "utf8", timeout: 8000, windowsHide: true }).trim();
    return Number(out.split(/\s+/)[0]);
  } catch {
    return 0;
  }
}

function enrichAlive(): boolean {
  try {
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { $_.CommandLine -match 'enrich-actors' } | Select-Object -ExpandProperty ProcessId"], { encoding: "utf8", timeout: 20000, windowsHide: true });
    return out.trim().length > 0;
  } catch {
    return true;
  }
}

function queueState(): "idle" | "busy" | "unknown" {
  try {
    const out = execFileSync("curl.exe", ["-fsS", "--max-time", "3", "http://127.0.0.1:8188/queue"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    const q = JSON.parse(out) as { queue_running?: unknown[]; queue_pending?: unknown[] };
    return (q.queue_running?.length ?? 0) + (q.queue_pending?.length ?? 0) > 0 ? "busy" : "idle";
  } catch {
    return "unknown";
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function blenderExe(): string | null {
  const local = process.env.LOCALAPPDATA;
  const candidates = [
    local ? path.join(local, "BlenderFoundation", "Blender53", "blender.exe") : "",
    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe",
    "C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe",
  ].filter(Boolean);
  return candidates.find((file) => existsSync(file)) ?? null;
}

async function one(label: string, fn: () => Promise<{ skipped?: boolean }>): Promise<"made" | "skipped" | "failed"> {
  let last = "unknown";
  let attempt = 1;
  let waits = 0;
  while (attempt <= 2) {
    try {
      const result = await fn();
      note(`${result.skipped ? "skip" : "made"} ${label}`);
      return result.skipped ? "skipped" : "made";
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      if (/already has a job|GPU is busy/i.test(last) && waits < 40) {
        waits += 1;
        if (waits % 6 === 1) note(`WAIT ${label} ${last}`);
        await sleep(5000);
        continue;
      }
      note(`retry ${attempt} ${label} ${last}`);
      attempt += 1;
    }
  }
  note(`FAIL ${label} ${last}`);
  return "failed";
}

async function main() {
  mkdirSync(logDir, { recursive: true });
  let ticks = 0;
  while (true) {
    const alive = enrichAlive();
    const lock = existsSync(lockFile);
    const queue = queueState();
    if (!alive && !lock && queue === "idle") break;
    if (ticks++ % 3 === 0) note(`WAIT expressions still running alive=${alive} lock=${lock} queue=${queue}`);
    if (gpuTemp() >= HOT_C && !alive) {
      note(`STOP temperature ${gpuTemp()}C`);
      return;
    }
    await sleep(20000);
  }

  const release = holdGpu("generate library");
  let failedInARow = 0;
  try {
    const actors = (await listActors()).sort((a, b) => a.id.localeCompare(b.id));
    note(`START details and profiles for ${actors.length} actors`);
    for (const actor of actors) {
      try {
        const crops = await extractDetailCrops(actor.id);
        note(`crops ${actor.id} made=${crops.made.length} skipped=${crops.skipped.length}`);
      } catch (error) {
        note(`FAIL crops ${actor.id} ${error instanceof Error ? error.message : String(error)}`);
      }
      try {
        const filled = await applyRecordedProfile(actor.id);
        if (filled.length) note(`profile ${actor.id} ${filled.join(",")}`);
      } catch (error) {
        note(`FAIL profile ${actor.id} ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const tiles: { pack: PackName; id: string }[] = [
      ...EXPRESSION_IDS.map((id) => ({ pack: "expression" as const, id })),
      ...PERFORMANCE_IDS.map((id) => ({ pack: "performance" as const, id })),
      ...INTERACTION_IDS.map((id) => ({ pack: "interaction" as const, id })),
      ...GENERATED_DETAIL_IDS.map((id) => ({ pack: "detail" as const, id })),
    ];
    note("START missing tiles and three-quarter back views");
    for (const actor of actors) {
      for (const tile of tiles) {
        if (gpuTemp() >= HOT_C) { note("STOP temperature"); return; }
        const current = await packTileCurrent(await readActor(actor.id), tile.pack, tile.id);
        if (current) continue;
        const outcome = await one(`${actor.id} ${tile.pack}:${tile.id}`, () => generatePackTile(actor.id, { pack: tile.pack, id: tile.id, seed: tile.pack === "detail" ? 41021 : 41001 }));
        failedInARow = outcome === "failed" ? failedInARow + 1 : 0;
        if (failedInARow >= 5) { note("STOP tiles failed five times in a row"); return; }
      }
    }

    note("SKIP actor wardrobe. Looks are made one actor and one outfit at a time. This pass does not dress the library.");

    note("START new location masters. Approved plates are not replaced.");
    for (const spec of LOCATION_MASTERS) {
      if (gpuTemp() >= HOT_C) { note("STOP temperature"); return; }
      await one(`location ${spec.id}`, () => generateLocationMaster(spec, 43001));
    }
    await one("location restaurant", () => regenerateRejectedMaster("restaurant", "Wide view of an empty restaurant dining room in the evening, wooden tables set with plain white plates, warm practical lights, brick wall, no people, no staff, no text, no logos, photorealistic, vertical 9:16.", 43101));
    await one("location train-station", () => regenerateRejectedMaster("train-station", "Wide view of a quiet train station platform in daylight, a bench, a timetable board with no readable words, no people, no text, no logos, photorealistic, vertical 9:16.", 43102));
    note("PROPS existing project sheets stay unlinked. The planner uses a prop sheet as soon as sheetFile is set, and that field has no pending state.");
    note(blenderExe() ? "BLENDER executable found. No render was started while this pass owns the GPU." : "BLENDER executable not installed. The optional set script is ready. No render was started.");
    note(`DONE actors=${actors.length} crops=${CROP_DETAIL_IDS.length}`);
  } finally {
    release();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
