/**
 * One comparison: a text-only room, and the same room edited from the Blender blockout.
 * Both files stay in blender/out. Neither is a location plate and neither is approved.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { runWorkflow, uniqueUploadName, uploadUnique } from "../src/lib/comfy/jobs";
import { holdGpu } from "../src/lib/projects/gpu-lock";
import { loadRecipe } from "../src/lib/recipes/load";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "../src/lib/recipes/preflight";
import { patchWorkflow } from "../src/lib/recipes/validate";
import { writeBufferExclusive } from "../src/lib/storage/atomic";

const ROOM = "A bright living room photographed straight on. A pale sofa is at the left, a low wood table is in the center, and a wide window in the far wall shows a pale sky. Oak floor. No people, no text, no logos.";
const OUT = path.join("blender", "out");

async function textOnly() {
  const r = loadRecipe("z-image-turbo-portrait");
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu("generate blender compare text");
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt: ROOM, seed: 43201, width: 1088, height: 1920, filenamePrefix: "studio/blender/compare-text" }), { label: "blender compare text", outputNode: r.manifest.outputNode ?? "", filenamePrefix: "studio/blender/compare-text", timeoutMs: 10 * 60_000, clientTag: "blender-compare-text", record: { kind: "other", label: "Blender compare: text only", subject: { type: "other", id: "blender-living-room" }, manifest: r.manifest } });
    await writeBufferExclusive(path.join(OUT, "compare-text.png"), run.bytes);
    console.log("text", run.bytes.length);
  } finally { release(); }
}

async function fromBlockout() {
  const still = await readFile(path.join(OUT, "living-room_wide_day-window.png"));
  const r = loadRecipe("qwen-image-edit-2511-reference");
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu("generate blender compare edit");
  try {
    await assertQueueIdle();
    const uploaded = await uploadUnique(still, uniqueUploadName("blender-916", "image", ".png"), "studio/blender", "image/png");
    const prompt = `Image 1 is a block model of a room. Turn it into a photoreal photograph. ${ROOM} Keep the camera and where the sofa, table and window sit.`;
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { image: uploaded.ref, prompt, negative: "people, text, logos", seed: 43202, filenamePrefix: "studio/blender/compare-blockout" }), { label: "blender compare blockout", outputNode: r.manifest.outputNode ?? "", filenamePrefix: "studio/blender/compare-blockout", timeoutMs: 10 * 60_000, clientTag: "blender-compare-blockout", record: { kind: "other", label: "Blender compare: from blockout", subject: { type: "other", id: "blender-living-room" }, manifest: r.manifest } });
    await writeBufferExclusive(path.join(OUT, "compare-blockout.png"), run.bytes);
    console.log("blockout", run.bytes.length);
  } finally { release(); }
}

async function main() {
  await textOnly();
  await fromBlockout();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
