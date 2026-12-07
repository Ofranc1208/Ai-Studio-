/**
 * What a keyframe or a clip is made from, worked out the same way at generation time (stamped
 * on the candidate or take as `sourceHash`) and now (freshness and the gates, D13). One code path:
 * the reference selection below is the one generation uses, so the two can never disagree.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MULTIREF_RECIPE, approvedReferenceAngles, type ReferenceAngle } from "@/lib/actors/reference-angles";
import type { Actor } from "@/lib/actors/schema";
import { actorDir, readActor } from "@/lib/actors/store";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { loadRecipe } from "@/lib/recipes/load";
import { clipSource, keyframeSource } from "./baseline";
import type { EnginePrompts } from "./context";
import { keyframeRoute, propSheet, shotLocks } from "./continuity";
import type { Project, Shot } from "./schema";
import { projectFile } from "./store";

export type FileInput = { $file: string };
export const isFileInput = (v: unknown): v is FileInput => typeof v === "object" && v !== null && typeof (v as FileInput).$file === "string";

/** The shot's actor's master portrait (library), or null when the shot has no actor or the actor has none. */
export async function actorMasterFor(shot: Pick<Shot, "refs">): Promise<{ actor: Actor; file: string; bytes: Buffer } | null> {
  const id = shot.refs.characterId;
  if (!id) return null;
  try {
    const a = await readActor(id);
    const file = a.references.masterPortrait;
    return file ? { actor: a, file, bytes: await readFile(path.join(actorDir(id), file)) } : null;
  } catch {
    return null;
  }
}

export type KeyframeRefs = {
  /** The recipe that runs: the multi-reference variant when angles or a prop go in. */
  recipeId: string;
  files: Array<[string, FileInput]>;
  master: Awaited<ReturnType<typeof actorMasterFor>>;
  angleRefs: ReferenceAngle[];
  prop: { name: string; file: string } | null;
};

/**
 * The references of a keyframe of this (already routed) shot. The project's cast is the source of
 * truth for identity: a shot with an actor on the Qwen reference recipe uses that actor's current
 * master as image 1. With APPROVED reference angles, the best match for the shot's explicit camera
 * goes in as image 2 (and 3). A prop the shot itself locks, with a reference photo, takes image 3.
 */
export async function keyframeRefs(p: Project, shot: Shot): Promise<KeyframeRefs> {
  if (!shot.recipe) throw new Error(`Shot ${shot.id} has no keyframe recipe.`);
  const files = Object.entries(shot.recipe.inputs).filter((e): e is [string, FileInput] => isFileInput(e[1]));
  const master = shot.recipe.id === "qwen-image-edit-2511-reference" && files.some(([k]) => k === "image") ? await actorMasterFor(shot) : null;
  const prop = master ? propSheet(shotLocks(p, shot)) : null;
  const angleRefs = master ? (await approvedReferenceAngles(master.actor, shot.camera)).slice(0, prop ? 1 : 2) : [];
  return { recipeId: angleRefs.length || prop ? MULTIREF_RECIPE : shot.recipe.id, files, master, angleRefs, prop };
}

const nonSeed = (inputs: Record<string, unknown>) => Object.fromEntries(Object.entries(inputs).filter(([k]) => k !== "seed"));

/** The source hash of a keyframe made from these references and prompts. */
export async function keyframeSourceOf(p: Project, shot: Shot, r: KeyframeRefs, prompts: EnginePrompts): Promise<string> {
  const refs: string[] = [];
  for (const [key, f] of r.files) refs.push(key === "image" && r.master ? `master ${r.master.actor.id} ${sha256(r.master.bytes)}` : `${key} ${f.$file} ${await sha256FileOrMissing(projectFile(p.id, f.$file))}`);
  for (const a of r.angleRefs) refs.push(`angle ${a.angle} v${a.version} ${a.file}`);
  if (r.prop) refs.push(`prop ${r.prop.file} ${await sha256FileOrMissing(projectFile(p.id, r.prop.file))}`);
  return keyframeSource({ prompt: prompts.image, negative: prompts.negative ?? shot.negativePrompt, recipe: r.recipeId, fingerprint: loadRecipe(r.recipeId).manifest.fingerprint, inputs: nonSeed(shot.recipe?.inputs ?? {}), refs });
}

/** What a keyframe of this shot would be made from now (routing included); null when that cannot be worked out. */
export async function keyframeSourceNow(p: Project, shot: Shot, prompts: EnginePrompts): Promise<string | null> {
  try {
    const route = keyframeRoute(p, shot);
    const routed: Shot = { ...shot, recipe: { id: route.recipeId, inputs: route.inputs }, refs: { ...shot.refs, characterId: route.portraitActorId ?? (route.identityActorId ? null : shot.refs.characterId) } };
    return await keyframeSourceOf(p, routed, await keyframeRefs(p, routed), prompts);
  } catch {
    return null;
  }
}

/** The source hash of a clip of this shot from this start image and audio. */
export const clipSourceOf = (shot: Shot, prompts: EnginePrompts, start: string | null, audio: string | null): string =>
  clipSource({ motion: prompts.motion, negative: prompts.negative ?? shot.negativePrompt, technique: shot.technique, durationS: shot.durationS, movement: shot.movement, motionRecipe: shot.motionRecipeId, start, audio });
