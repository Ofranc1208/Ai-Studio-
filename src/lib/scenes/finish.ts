/**
 * Finish a scene's current still (Kandinsky 2x). The finished file is a NEW
 * file in the scene folder and is listed under `scene.finishes` with its
 * provenance. The still itself, its version and its approval are untouched.
 */
import { finishImageFile, type Creativity, type FinishDeps } from "@/lib/finish/kandinsky";
import type { Scene } from "./schema";
import { readScene, sceneFile, writeScene } from "./store";

export async function finishScene(id: string, creativity: Creativity = 0, deps: FinishDeps = {}): Promise<{ scene: Scene; finish: Scene["finishes"][number] }> {
  const before = await readScene(id);
  const rec = await finishImageFile(sceneFile(id, before.image.file), creativity, deps);
  const finish = {
    step: rec.step,
    model: rec.model,
    modelId: rec.modelId,
    license: rec.license,
    settings: rec.settings,
    sourceVersion: before.version,
    source: rec.source,
    output: rec.output,
    provenanceFile: `${rec.output.file}.json`,
    seconds: rec.seconds,
    peakVramMiB: rec.peakVramMiB,
    at: rec.at,
  };
  // Re-read: the job took a while and the scene may have changed meanwhile.
  const latest = await readScene(id);
  const scene = await writeScene({
    ...latest,
    finishes: [...latest.finishes, finish],
    history: [...latest.history, { at: rec.at, event: "finished", detail: `${rec.step} c${creativity} v${before.version} -> ${rec.output.file} (${rec.output.width}x${rec.output.height})` }],
    updatedAt: rec.at,
  });
  return { scene, finish };
}

/** Plain rows for the UI's finished-files list. */
export const finishedItems = (finishes: Scene["finishes"]) =>
  finishes.map((f) => ({ file: f.output.file, width: f.output.width, height: f.output.height, creativity: f.settings.creativity, sourceVersion: f.sourceVersion, seconds: f.seconds, peakVramMiB: f.peakVramMiB, at: f.at }));
