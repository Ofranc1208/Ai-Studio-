/**
 * One new board seed per outfit that is not already on the current prompt.
 * At most three seeds per outfit and 90 attempts in total. Older files stay.
 * Nothing is approved. Fitted looks are not generated here.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { BOARD_ORDER, COLLECTION } from "../src/lib/wardrobe/collection";
import { generateWardrobeBoard, replaceWardrobeBoard } from "../src/lib/library/continue";
import { ensureStarterOutfits, outfitDir, readOutfit, syncStarterMetadata } from "../src/lib/wardrobe/store";
import { managedLibraryRoot } from "../src/lib/storage/roots";

const MAX_SEEDS = 3;
const MAX_ATTEMPTS = 90;
const LOG = path.join(managedLibraryRoot(), "wardrobe", "board-run.json");

type Row = { seeds: number[]; files: string[]; note: string };
type RunLog = { attempts: number; rows: Record<string, Row> };

function note(line: string) {
  console.log(`${new Date().toISOString()} ${line}`);
}

async function load(): Promise<RunLog> {
  try {
    const parsed = JSON.parse(await readFile(LOG, "utf8")) as RunLog;
    return { attempts: parsed.attempts ?? 0, rows: parsed.rows ?? {} };
  } catch {
    return { attempts: 0, rows: {} };
  }
}

async function save(log: RunLog) {
  await writeFile(LOG, JSON.stringify(log, null, 2));
}

async function currentPrompt(id: string): Promise<string | null> {
  const outfit = await readOutfit(id);
  if (!outfit?.file) return null;
  try {
    const sidecar = JSON.parse(await readFile(path.join(outfitDir(outfit.category, outfit.id), outfit.file.replace(/\.png$/, ".json")), "utf8")) as { prompt?: string };
    return sidecar.prompt ?? null;
  } catch {
    return null;
  }
}

async function main() {
  const limit = Number(process.env.WARDROBE_LIMIT ?? "6");
  const changed = await syncStarterMetadata();
  await ensureStarterOutfits();
  note(`metadata updated ${changed.length}; limit ${limit}`);
  const log = await load();
  let made = 0;
  for (const id of BOARD_ORDER) {
    if (made >= limit) break;
    if (log.attempts >= MAX_ATTEMPTS) {
      note("STOP 90 board attempts used");
      break;
    }
    const item = COLLECTION.find((row) => row.id === id);
    if (!item) continue;
    const row = log.rows[id] ?? { seeds: [], files: [], note: "" };
    if (row.seeds.length >= MAX_SEEDS) {
      note(`SKIP ${id} three seeds used`);
      continue;
    }
    const force = new Set((process.env.WARDROBE_FORCE ?? "").split(",").map((s) => s.trim()).filter(Boolean));
    if (!force.has(id) && (await currentPrompt(id)) === item.prompt) {
      note(`SKIP ${id} current file matches this prompt`);
      continue;
    }
    const outfit = await readOutfit(id);
    const seed = 42101 + row.seeds.length;
    try {
      const result = outfit?.file ? await replaceWardrobeBoard(id, seed) : await generateWardrobeBoard(id, seed);
      const file = "file" in result && result.file ? result.file : "board_v1.png";
      row.seeds.push(seed);
      row.files.push(file);
      row.note = "pending review";
      log.rows[id] = row;
      log.attempts += 1;
      made += 1;
      await save(log);
      note(`BOARD ${id} ${file} seed ${seed} attempts ${log.attempts}`);
    } catch (error) {
      row.seeds.push(seed);
      row.note = error instanceof Error ? error.message : String(error);
      log.rows[id] = row;
      log.attempts += 1;
      made += 1;
      await save(log);
      note(`FAIL ${id} seed ${seed}: ${row.note}`);
    }
  }
  note(`done this pass ${made}; total attempts ${log.attempts}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
