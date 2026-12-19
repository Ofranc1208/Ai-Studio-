/**
 * Save the prepared keyframe graph so ComfyUI can open it.
 * Purpose: write the same dry-run graph Generate would submit.
 * Inputs: the project and the primary shot.
 * Outputs: a graph file under the project. This does not call /prompt.
 * Dependencies: generateShot dry run and the project store.
 * Side effects: one JSON file.
 * Consumers: the story route.
 * Must not: queue a ComfyUI job.
 * Tests: prep.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { generateShot } from "@/lib/projects/generate";
import { projectFile } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";

export async function savePictureGraph(projectId: string, shotId: string): Promise<{ graphRel: string }> {
  const dry = await generateShot(projectId, shotId, { step: "keyframe", dryRun: true }, { picture: true });
  if (!dry || typeof dry !== "object" || !("graph" in dry)) throw new StudioError("validation", "The prepared graph could not be saved.");
  const rel = `platforms/youtube-shorts/graphs/${shotId}.json`;
  await writeJsonAtomic(projectFile(projectId, rel), dry.graph);
  return { graphRel: `${projectId}/${rel}` };
}
