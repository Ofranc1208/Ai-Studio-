/**
 * Mechanical shot outline from spoken durations.
 * Purpose: turn saved lines and beats into shots and cuts that respect maxCutS.
 * Inputs: the spoken lines, the beats, and the cut ceiling.
 * Outputs: shots and cuts on the same project. Shots that already have media stay.
 * Dependencies: the spoken-duration helper and the project store.
 * Side effects: writes shots and cuts.
 * Consumers: the story route, after a story has been saved.
 * Must not: rewrite narration or call a model.
 * Tests: the cross-department Shorts fixture.
 */
import { StudioError } from "@/lib/comfy/errors";
import { ShotSchema, type Project, type Shot } from "@/lib/projects/schema";
import { readProject, writeProject } from "@/lib/projects/store";
import { spokenSeconds } from "../timing";

export function cutLengths(seconds: number, maxCutS: number): number[] {
  const max = Math.max(0.5, maxCutS);
  const total = Math.max(0.5, Math.round(seconds * 100) / 100);
  const count = Math.max(1, Math.ceil(total / max - 1e-9));
  const part = Math.round((total / count) * 100) / 100;
  const lengths: number[] = [];
  let used = 0;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const duration = last ? Math.round((total - used) * 100) / 100 : part;
    lengths.push(Math.min(max, Math.max(0.1, duration)));
    used += part;
  }
  return lengths;
}

function shotId(index: number): string {
  return `s${String(index).padStart(2, "0")}`;
}

function hasMedia(shot: Shot): boolean {
  return shot.candidates.length > 0 || shot.takes.length > 0 || Boolean(shot.selectedTakeId);
}

export function buildOutline(
  lines: Array<{ id: string; narration: string; authorizationIds: string[] }>,
  beats: Array<{ id: string; purpose: string; lineIds: string[] }>,
  maxCutS: number,
) {
  const shots: Shot[] = [];
  const cuts: Project["edit"]["cuts"] = [];
  let order = 0;
  for (const beat of beats) {
    const spoken = beat.lineIds
      .map((id) => lines.find((line) => line.id === id)?.id)
      .filter((id): id is string => Boolean(id));
    const seconds = Math.max(0.5, beat.lineIds.reduce((sum, id) => sum + spokenSeconds(lines.find((line) => line.id === id)?.narration ?? ""), 0));
    const claimIds = [...new Set(beat.lineIds.flatMap((id) => lines.find((line) => line.id === id)?.authorizationIds ?? []))];
    for (const durationS of cutLengths(seconds, maxCutS)) {
      order += 1;
      const id = shotId(order);
      shots.push(ShotSchema.parse({
        id,
        order,
        beat: beat.id,
        durationS,
        technique: "still-motion",
        lineIds: spoken,
        claimIds,
        notes: "[Mock] Visual hold for " + beat.purpose + ". No image has been generated.",
      }));
      cuts.push({ shotId: id, inS: 0, durationS, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: "" });
    }
  }
  return { shots, cuts };
}

export async function rebuildOutline(projectId: string) {
  const project = await readProject(projectId);
  if (project.script.source !== "youtube-shorts") throw new StudioError("validation", "Write the YouTube Shorts story before the visual outline.");
  const kept = project.shots.filter(hasMedia);
  const outline = buildOutline(project.script.lines, project.beats, project.format.maxCutS);
  const covered = new Set(kept.map((shot) => shot.beat));
  const added = outline.shots.filter((shot) => !covered.has(shot.beat));
  const addedCuts = outline.cuts.filter((cut) => added.some((shot) => shot.id === cut.shotId));
  await writeProject({
    ...project,
    shots: [...kept, ...added],
    edit: { ...project.edit, cuts: [...project.edit.cuts.filter((cut) => kept.some((shot) => shot.id === cut.shotId)), ...addedCuts] },
    updatedAt: new Date().toISOString(),
  });
}
