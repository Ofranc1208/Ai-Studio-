/**
 * After the look batch and the board correction have both exited, render the
 * residential Blender prototype and inventory the libraries. Does not approve anything.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ANGLES } from "../src/lib/actors/schema";
import { currentVersion } from "../src/lib/actors/angles";
import { actorDir, listActors } from "../src/lib/actors/store";
import { CROP_DETAIL_IDS, EXPRESSION_IDS, INTERACTION_IDS, PERFORMANCE_IDS } from "../src/lib/actors/packs";
import { readVision } from "../src/lib/library/vision-notes";
import { listLocations, plateFile } from "../src/lib/locations/store";
import { listProjects } from "../src/lib/projects/store";
import { listOutfits, outfitFile } from "../src/lib/wardrobe/store";

const lockFile = path.join(os.tmpdir(), "mm-decision", "gpu.lock");
const BLENDER = [
  process.env.LOCALAPPDATA + "\\BlenderFoundation\\Blender53\\blender.exe",
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe",
];

function note(line: string) {
  console.log(`${new Date().toISOString()} ${line}`);
}

function scriptAlive(fragment: string): boolean {
  const ps = `Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like '*${fragment}*' -and $_.CommandLine -notlike '*finish-after-batches*' } | Select-Object -ExpandProperty ProcessId`;
  const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { encoding: "utf8" });
  return out.trim().length > 0;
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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function inventory(): Promise<void> {
  const actors = await listActors();
  const outfits = await listOutfits();
  const outfitIds = outfits.map((o) => o.id);
  let missingMaster = 0;
  let missingAngle = 0;
  let missingPack = 0;
  let looks = 0;
  let unpinned = 0;
  let brokenSuitability = 0;
  for (const actor of actors) {
    const master = actor.references.masterPortrait;
    if (!master || !(await exists(path.join(actorDir(actor.id), master)))) missingMaster += 1;
    for (const angle of ANGLES) {
      const cur = currentVersion(actor.angles[angle]);
      if (!cur || !(await exists(path.join(actorDir(actor.id), cur.file)))) missingAngle += 1;
    }
    for (const [pack, ids] of [["expression", EXPRESSION_IDS], ["performance", PERFORMANCE_IDS], ["interaction", INTERACTION_IDS], ["detail", CROP_DETAIL_IDS]] as const) {
      for (const id of ids) {
        const cur = currentVersion(actor.packs?.[pack]?.[id]);
        if (!cur || !(await exists(path.join(actorDir(actor.id), cur.file)))) missingPack += 1;
      }
    }
    const vision = await readVision("actor", actor.id);
    for (const id of outfitIds) {
      const cur = currentVersion(actor.packs?.outfit?.[id]);
      if (!cur) continue;
      looks += 1;
      if (!cur.outfitSha256) unpinned += 1;
      if (!(await exists(path.join(actorDir(actor.id), cur.file)))) missingPack += 1;
    }
    const copied = vision?.notes.some((n) => /one (office|casual|training|home|formal|outdoor) set/i.test(n.suitability)) ?? false;
    if (copied) brokenSuitability += 1;
  }
  let outfitMissing = 0;
  for (const outfit of outfits) {
    const file = outfitFile(outfit);
    if (!file || !(await exists(file))) outfitMissing += 1;
    const vision = await readVision("outfit", outfit.id);
    if (vision?.notes.some((n) => n.suitability === outfit.description)) brokenSuitability += 1;
  }
  const locations = await listLocations();
  let plates = 0;
  let plateMissing = 0;
  for (const location of locations) {
    for (const plate of location.plates) {
      plates += 1;
      if (!(await exists(plateFile(location.profile.id, plate.file)))) plateMissing += 1;
    }
  }
  let propSheets = 0;
  let props = 0;
  for (const project of await listProjects()) {
    for (const prop of project.continuity.props) {
      props += 1;
      if (prop.sheetFile) propSheets += 1;
    }
  }
  const blender = BLENDER.find((file) => existsSync(file)) ?? "missing";
  const stills = existsSync(path.join("blender", "out")) ? readdirSync(path.join("blender", "out")).filter((n) => n.endsWith(".png")) : [];
  note(`INVENTORY actors=${actors.length} missingMaster=${missingMaster} missingAngle=${missingAngle} missingPack=${missingPack}`);
  note(`INVENTORY looks=${looks} unpinned=${unpinned} outfits=${outfits.length} outfitFileMissing=${outfitMissing} copiedSuitability=${brokenSuitability}`);
  note(`INVENTORY locations=${locations.length} plates=${plates} plateMissing=${plateMissing} props=${props} withSheet=${propSheets}`);
  note(`INVENTORY blender=${blender} stills=${stills.length} ${stills.join(",")}`);
}

async function renderResidence(): Promise<void> {
  note("SKIP blender bulk render. The authorized test is one 9:16 still, scripts/blender-compare.ts. This waiter does not render more rooms.");
}

async function main(): Promise<void> {
  let ticks = 0;
  while (scriptAlive("wardrobe-boards.ts") || scriptAlive("wardrobe-looks.ts") || existsSync(lockFile) || queueBusy()) {
    if (ticks++ % 6 === 0) note(`WAIT boards=${scriptAlive("wardrobe-boards.ts")} looks=${scriptAlive("wardrobe-looks.ts")} lock=${existsSync(lockFile)} queue=${queueBusy() ? "busy" : "idle"}`);
    await sleep(30000);
  }
  await renderResidence();
  await inventory();
  note("DONE finish");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
