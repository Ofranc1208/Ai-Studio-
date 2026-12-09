/**
 * Standalone generic prop stills. One object each. Pending review.
 * They are not attached to a project and sheetFile is never set.
 * A file that already exists is skipped. One seed. No retry loop.
 */
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generatePropReference } from "../src/lib/library/continue";
import { managedLibraryRoot } from "../src/lib/storage/roots";

const GROUND = "Studio product photograph on a seamless warm-white background. Soft even light. Exactly one object, fully visible, realistic proportions. No logo, no readable text, no second object, no person.";

const PROPS: { id: string; name: string; object: string }[] = [
  { id: "smartphone", name: "Smartphone", object: "one modern smartphone lying face up with a blank black screen and no logo" },
  { id: "tablet", name: "Tablet", object: "one tablet lying face up with a blank light-grey screen and no logo" },
  { id: "laptop", name: "Laptop", object: "one open laptop with a blank light-grey screen, a plain keyboard, and no logo" },
  { id: "mug", name: "Mug", object: "one empty stoneware mug in warm white" },
  { id: "water-glass", name: "Water glass", object: "one empty clear glass tumbler" },
  { id: "water-bottle", name: "Water bottle", object: "one plain stainless-steel water bottle with a screw cap and no logo" },
  { id: "supplement-bottle", name: "Supplement bottle", object: "one plain white plastic bottle with a white cap and no label" },
  { id: "pill-organizer", name: "Pill organizer", object: "one plain white pill box with unmarked compartments, the lid open, and plain white tablets sitting inside the compartments" },
  { id: "keys", name: "Keys", object: "two ordinary house keys on one plain steel ring" },
  { id: "wallet", name: "Wallet", object: "one closed brown leather bifold wallet" },
  { id: "handbag", name: "Handbag", object: "one structured black leather handbag with a short handle and no logo" },
  { id: "notebook", name: "Notebook", object: "one closed kraft-paper notebook with a blank cover" },
  { id: "pen", name: "Pen", object: "one black ballpoint pen" },
  { id: "folder", name: "Document folder", object: "one plain manila folder, closed, with no writing" },
  { id: "dinner-plate", name: "Dinner plate", object: "one empty round white ceramic dinner plate" },
  { id: "cutting-board", name: "Cutting board", object: "one rectangular wooden cutting board" },
  { id: "saucepan", name: "Saucepan", object: "one empty stainless-steel saucepan with one handle" },
  { id: "mixing-bowl", name: "Mixing bowl", object: "one empty clear glass mixing bowl" },
  { id: "dumbbell", name: "Dumbbell", object: "one black hexagonal dumbbell with no brand mark" },
  { id: "yoga-mat", name: "Yoga mat", object: "one rolled charcoal yoga mat with no logo" },
  { id: "jump-rope", name: "Jump rope", object: "one coiled jump rope with plain black handles" },
  { id: "eyeglasses", name: "Eyeglasses", object: "one pair of thin metal eyeglasses, folded" },
  { id: "book", name: "Book", object: "one closed hardcover book with a plain cream cover and no title" },
  { id: "tote", name: "Tote bag", object: "one plain natural canvas tote bag standing upright, with no print" },
  { id: "kettle", name: "Kettle", object: "one stainless-steel kettle with the lid closed" },
  { id: "herb-pot", name: "Potted herb", object: "one small basil plant in a plain terracotta pot" },
];

async function main() {
  const log = path.join(managedLibraryRoot(), "props", "board-run.json");
  await mkdir(path.dirname(log), { recursive: true });
  let prior: { id: string; result: string }[] = [];
  try { prior = JSON.parse(await readFile(log, "utf8")); } catch { /* first run */ }
  const done = new Set(prior.map((row) => row.id));
  for (const prop of PROPS) {
    if (done.has(prop.id)) continue;
    const prompt = `${GROUND} The object is ${prop.object}.`;
    const result = await generatePropReference({ id: prop.id, name: prop.name, prompt }, 44001);
    const row = { id: prop.id, result: "skipped" in result && result.skipped ? "kept" : "made" };
    prior.push(row);
    await writeFile(log, JSON.stringify(prior, null, 2));
    await appendFile(path.join(managedLibraryRoot(), "props", "board-run.log"), `${new Date().toISOString()} ${row.id} ${row.result}\n`);
    console.log(row.id, row.result);
  }
  console.log(`props ${prior.length}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
