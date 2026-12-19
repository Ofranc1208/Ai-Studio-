/**
 * Motion handoff for pictures the visual proposal marked as motion.
 * Purpose: set the existing clip technique once an approved still belongs to this visual revision.
 * Inputs: the current pictures and the accepted revision.
 * Outputs: which shots were handed over, and which are still waiting.
 * Dependencies: the project store and the image approval pin.
 * Side effects: shot technique and motion prompt. Does not call a model, start a GPU job, or approve a clip.
 * Consumers: the story route.
 * Must not: renumber shots, mark Motion Director complete, or pass an unapproved still.
 * Tests: phases.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { effectiveApproval } from "@/lib/quality/approval";
import { IMAGE_PIN } from "@/lib/projects/refs";
import type { Shot } from "@/lib/projects/schema";
import { updateLocked } from "@/lib/projects/store";
import { stillRevisionNote } from "./requirements";

export function motionBlock(shot: Shot, revision: string): string | null {
  if (!shot.startImage) return `${shot.id} has no still.`;
  if (!shot.startImage.note.includes(stillRevisionNote(revision))) return `${shot.id} is not the still for this visual revision.`;
  if (!shot.startImage.sha256) return `${shot.id} has no image hash to approve.`;
  const effective = effectiveApproval(shot.imageApproval, { [IMAGE_PIN]: shot.startImage.sha256 });
  if (effective.status !== "approved") return `${shot.id} is not an approved still.`;
  return null;
}

export async function handToMotion(projectId: string, pictures: Array<{ shotIds: string[]; stillOrMotion: "still" | "motion"; intent: string }>, revision: string, hooks?: { afterRead?: () => Promise<void> }) {
  if (hooks?.afterRead) await hooks.afterRead();
  const handed: string[] = [];
  const waiting: string[] = [];
  await updateLocked(projectId, (project) => {
    handed.length = 0;
    waiting.length = 0;
    const shots = project.shots.map((shot) => {
      const picture = pictures.find((item) => item.shotIds.includes(shot.id));
      if (!picture || picture.stillOrMotion !== "motion") return shot;
      const block = motionBlock(shot, revision);
      if (block) {
        waiting.push(block);
        return shot;
      }
      handed.push(shot.id);
      if (shot.technique === "broll-i2v" || shot.technique === "talking") return shot;
      return { ...shot, technique: "broll-i2v" as const, motionPrompt: shot.motionPrompt || picture.intent };
    });
    if (handed.length === 0 && waiting.length === 0) throw new StudioError("validation", "No picture asks for motion. Nothing was changed.");
    if (handed.length === 0) return project;
    return { ...project, shots, history: [...project.history, { at: new Date().toISOString(), event: "motion_handoff", detail: handed.join(",") }], updatedAt: new Date().toISOString() };
  });
  return { handed, waiting };
}
