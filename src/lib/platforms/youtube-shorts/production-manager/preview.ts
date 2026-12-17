/**
 * Production read for the Shorts screen.
 * Purpose: show the compiler output and warn when a recipe cannot follow a named movement.
 * Inputs: the project and the shots already listed for the screen.
 * Outputs: compiled prompts and a motion warning per shot.
 * Dependencies: the existing compiler, the keyframe planner, and the shared motion library.
 * Side effects: none. Does not start a GPU job.
 * Consumers: the Shorts screen read.
 * Must not: invent a visual or motion idea, or approve a file.
 * Tests: the cross-department Shorts fixture.
 */
import { resolveMotion } from "@/lib/library/motion";
import { applyMotionControl, MOTION_UNSUPPORTED } from "@/lib/production/compiler";
import { loadFacts, planKeyframe } from "@/lib/production/plan";
import { motionControlFor } from "@/lib/projects/motion";
import type { Project } from "@/lib/projects/schema";

export async function productionPreview(project: Project, shots: Array<{ id: string; motionId: string; motionRecipeId: string | null }>) {
  const facts = await loadFacts(project).catch(() => ({ actors: [], locations: [] }));
  return Promise.all(shots.map(async (shot) => {
    const source = project.shots.find((item) => item.id === shot.id);
    let compiledImage = "";
    let compiledMotion = "";
    if (source) {
      try {
        const planned = await planKeyframe(project, source, facts);
        compiledImage = planned.compiled.image;
        compiledMotion = planned.compiled.motion;
      } catch {
        compiledImage = "";
      }
    }
    if (!shot.motionId) return { id: shot.id, motionWarning: "", motionPreview: "", compiledImage, compiledMotion };
    const resolved = await resolveMotion(shot.motionId);
    const control = motionControlFor(resolved?.workflows ?? [], shot.motionRecipeId || "ltx-2.5-i2v");
    const notes = applyMotionControl([], control);
    return {
      id: shot.id,
      motionWarning: notes.includes(MOTION_UNSUPPORTED) ? MOTION_UNSUPPORTED : "",
      motionPreview: resolved?.file ?? "",
      compiledImage,
      compiledMotion,
    };
  }));
}
