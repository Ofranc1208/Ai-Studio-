/**
 * Sequential, resumable supplemental references for every actor.
 * Skips a tile that already has a current file from the current master.
 * New files stay pending review. One GPU owner for the whole run.
 *
 *   npx tsx scripts/enrich-actors.ts
 *   npx tsx scripts/enrich-actors.ts --limit=1
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { generatePackTile } from "@/lib/actors/generate-pack";
import { EXPRESSION_IDS, INTERACTION_IDS, PERFORMANCE_IDS, type PackName } from "@/lib/actors/packs";
import { listActors } from "@/lib/actors/store";
import { holdGpu } from "@/lib/projects/gpu-lock";

const SEED = 41001;
const HOT_C = 88;
const logDir = path.join(os.tmpdir(), "studio-enrich");
const logFile = path.join(logDir, "progress.log");
const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.slice("--limit=".length) ?? "0");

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

function queueBusy(): boolean {
  try {
    const out = execFileSync("curl.exe", ["-fsS", "--max-time", "3", "http://127.0.0.1:8188/queue"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    const q = JSON.parse(out) as { queue_running?: unknown[]; queue_pending?: unknown[] };
    return (q.queue_running?.length ?? 0) + (q.queue_pending?.length ?? 0) > 0;
  } catch {
    return true;
  }
}

const core: { pack: PackName; id: string }[] = [
  ...EXPRESSION_IDS.map((id) => ({ pack: "expression" as const, id })),
  ...PERFORMANCE_IDS.map((id) => ({ pack: "performance" as const, id })),
  ...INTERACTION_IDS.map((id) => ({ pack: "interaction" as const, id })),
];

/** A busy queue is the previous tile still rendering. Wait for it instead of skipping the rest of the library. */
async function waitForQueue(label: string): Promise<void> {
  let waits = 0;
  while (queueBusy()) {
    const temp = gpuTemp();
    if (temp >= HOT_C) {
      note(`STOP temperature ${temp}C while waiting ${label}`);
      process.exit(2);
    }
    if (waits++ % 12 === 0) note(`WAIT queue busy before ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function one(actorId: string, pack: PackName, id: string): Promise<"made" | "skipped" | "failed"> {
  let last = "unknown";
  let attempt = 1;
  let waits = 0;
  while (attempt <= 2) {
    try {
      await waitForQueue(`${actorId} ${pack}:${id}`);
      const result = await generatePackTile(actorId, { pack, id, seed: SEED });
      if ("skipped" in result && result.skipped) {
        note(`skip ${actorId} ${pack}:${id}`);
        return "skipped";
      }
      note(`made ${actorId} ${pack}:${id}`);
      return "made";
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      if (/already has a job|GPU is busy/i.test(last) && waits < 40) {
        waits += 1;
        if (waits % 6 === 1) note(`WAIT ${actorId} ${pack}:${id} ${last}`);
        await sleep(5000);
        continue;
      }
      note(`retry ${attempt} ${actorId} ${pack}:${id} ${last}`);
      attempt += 1;
    }
  }
  note(`FAIL ${actorId} ${pack}:${id} ${last}`);
  return "failed";
}

async function main() {
  mkdirSync(logDir, { recursive: true });
  await waitForQueue("batch");
  const actors = (await listActors()).sort((a, b) => a.id.localeCompare(b.id));
  const release = holdGpu("generate enrich");
  let made = 0;
  let failed = 0;
  let skipped = 0;
  try {
    note(`START ${actors.length} actors limit=${limit || "none"}`);
    for (const actor of actors) {
      const temp = gpuTemp();
      if (temp >= HOT_C) {
        note(`STOP temperature ${temp}C`);
        break;
      }
      const tiles = core;
      for (const tile of tiles) {
        if (limit && made >= limit) {
          note(`STOP limit ${limit} reached made=${made} skipped=${skipped} failed=${failed}`);
          return;
        }
        const outcome = await one(actor.id, tile.pack, tile.id);
        if (outcome === "made") made += 1;
        else if (outcome === "skipped") skipped += 1;
        else failed += 1;
      }
    }
    note(`DONE made=${made} skipped=${skipped} failed=${failed}`);
  } finally {
    release();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
