/**
 * One shared picture file on the project.
 * Purpose: write the still onto every shot in the picture, and recover a failed save.
 * Inputs: the rendered file, its hash, and the shot ids.
 * Outputs: the updated project, or a recovery pointer.
 * Dependencies: the project lock and the visual-direction pin.
 * Side effects: project.json, or recoverable-still.json when the save fails after a scene exists.
 * Consumers: stills.ts and stills-files/render.ts.
 * Must not: import stills.ts, approve the picture, or call ComfyUI.
 */
import { readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { effectiveApproval, pendingApproval } from "@/lib/quality/approval";
import { IMAGE_PIN } from "@/lib/projects/refs";
import type { Project, Shot, Take } from "@/lib/projects/schema";
import { projectFile, readProject, updateLocked, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { readVisualRecord, visualDirectionCurrent } from "../../visual-director/plan";
import { prepMismatch, readPrep } from "../prep";
import { stillRevisionNote, type PictureInput } from "../requirements";

export const RECOVERY_FILE = "platforms/youtube-shorts/recoverable-still.json";
export type SaveProject = (project: Project) => Promise<Project>;

export function imageApproved(shot: Shot): boolean {
  return effectiveApproval(shot.imageApproval, { [IMAGE_PIN]: shot.startImage?.sha256 ?? "" }).status === "approved";
}

export async function commitStill(
  projectId: string,
  shotIds: string[],
  revision: string,
  overlay: string,
  file: string,
  hash: string,
  extra: { candidate: Take | null; recipe: Shot["recipe"] | null; imagePrompt?: string; technique?: Shot["technique"]; event?: string },
  save: SaveProject,
) {
  const record = await readVisualRecord(projectId);
  const ref = { kind: "file" as const, id: null, file, sha256: hash, version: 1, note: stillRevisionNote(revision) };
  const primary = shotIds[0]!;
  const at = new Date().toISOString();
  const build = (current: Project): Project => {
    if (record && (record.revision !== revision || !visualDirectionCurrent(current, record))) {
      throw new StudioError("validation", "The visual direction changed during preparation. Nothing was saved.");
    }
    const named = current.shots.filter((shot) => shotIds.includes(shot.id));
    if (named.length !== shotIds.length) throw new StudioError("validation", "That shot is not on this project.");
    if (named.some((shot) => imageApproved(shot))) throw new StudioError("validation", "An approved still is on this picture. Nothing was replaced.");
    const shots = current.shots.map((shot) => {
      if (!shotIds.includes(shot.id)) return shot;
      const candidates = extra.candidate ? [...shot.candidates, { ...extra.candidate }] : shot.candidates;
      return {
        ...shot,
        technique: extra.technique ?? shot.technique,
        recipe: shot.id === primary && extra.recipe ? extra.recipe : shot.recipe,
        imagePrompt: shot.id === primary && extra.imagePrompt ? extra.imagePrompt : shot.imagePrompt,
        startImage: ref,
        candidates,
        onScreenText: overlay || shot.onScreenText,
        imageApproval: pendingApproval(),
        approval: pendingApproval(),
      };
    });
    return {
      ...current,
      shots,
      history: [...current.history, { at, event: extra.event ?? "picture_still", detail: `${shotIds.join(",")} ${file}` }],
      updatedAt: at,
    };
  };
  if (save === writeProject) {
    await updateLocked(projectId, async (current) => build(current));
    return;
  }
  const current = await readProject(projectId);
  await save(build(current));
}

export async function writeRecoveredStill(projectId: string, body: { sceneId: string; shotIds: string[]; revision: string; file: string; sha256: string }) {
  await writeJsonAtomic(projectFile(projectId, RECOVERY_FILE), body);
}

export async function adoptRecoveredStill(projectId: string, pictures: PictureInput[], save: SaveProject = writeProject) {
  const pointer = JSON.parse(await readFile(projectFile(projectId, RECOVERY_FILE), "utf8")) as { sceneId?: string; shotIds?: string[]; revision?: string; file?: string; sha256?: string };
  if (!pointer.sceneId || !pointer.revision || !pointer.file || !pointer.sha256 || !pointer.shotIds?.length) {
    throw new StudioError("validation", "There is no recovered picture to adopt.");
  }
  const wanted = [...pointer.shotIds].sort().join(",");
  if (!pictures.some((picture) => [...picture.shotIds].sort().join(",") === wanted)) {
    throw new StudioError("validation", "Those shots are not one picture. Nothing was saved.");
  }
  const project = await readProject(projectId);
  const mismatch = prepMismatch(project, await readPrep(projectId), pointer.shotIds);
  if (mismatch) throw new StudioError("validation", mismatch);
  const bytes = await readFile(projectFile(projectId, pointer.file));
  if (sha256(bytes) !== pointer.sha256) throw new StudioError("validation", "The recovered file does not match the recorded picture. Nothing was saved.");
  await commitStill(projectId, pointer.shotIds, pointer.revision, "", pointer.file, pointer.sha256, { candidate: null, recipe: null }, save);
  await rm(projectFile(projectId, RECOVERY_FILE), { force: true });
  return readProject(projectId);
}

export async function readRecoveredStill(projectId: string): Promise<{ shotIds: string[]; sceneId: string } | null> {
  try {
    const pointer = JSON.parse(await readFile(projectFile(projectId, RECOVERY_FILE), "utf8")) as { shotIds?: string[]; sceneId?: string };
    if (!pointer.sceneId || !pointer.shotIds?.length) return null;
    return { shotIds: pointer.shotIds, sceneId: pointer.sceneId };
  } catch {
    return null;
  }
}
