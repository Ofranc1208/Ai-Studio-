/**
 * The generation plan of one shot: the single deterministic path from the contract to what is
 * sent to ComfyUI. Generation, dry runs, freshness and the Generation Inspector all call these
 * functions, so the hash stamped on a version and the hash computed later come from the same code.
 *
 * keyframe: contract -> resolved shot -> person routing -> available references -> recipe choice
 *           (capabilities) -> slot assignment -> compiled prompts -> patch values -> source hash
 * clip:     contract -> resolved shot -> motion recipe -> compiled prompts -> source hash
 */
import { readActor } from "@/lib/actors/store";
import { getLipSyncEngine } from "@/lib/lipsync/engine";
import { readLocation, type Location } from "@/lib/locations/store";
import type { Actor } from "@/lib/actors/schema";
import { keyframeRoute, PERSON_RECIPE, type KeyframeRoute } from "@/lib/projects/continuity";
import { clipSource, keyframeSource } from "@/lib/projects/baseline";
import { castOf } from "@/lib/projects/cast";
import { resolveBrollRecipe } from "@/lib/projects/motion";
import type { Project, Shot } from "@/lib/projects/schema";
import { recipeInputsKept } from "@/lib/recipes/inputs";
import { loadRecipe } from "@/lib/recipes/load";
import { recipeCapabilities, type RecipeCapabilities } from "./capabilities";
import { compileShot, type Compiled } from "./compiler";
import { contractRevision } from "./contract";
import { availableReferences, planReferences, selectionFor, type ReferencePlan } from "./references";
import { resolveShot, type ResolvedShot, type ResolveFacts } from "./resolve";

export const MULTIREF_RECIPE = "qwen-image-edit-2511-multiref";
const QWEN = new Set([PERSON_RECIPE, MULTIREF_RECIPE]);

/** The library records a plan reads: every actor any shot names, and the project's locations with plates. */
export async function loadFacts(p: Pick<Project, "cast" | "shots" | "locations">): Promise<ResolveFacts> {
  const ids = new Set<string>([...castOf(p).map((c) => c.actorId), ...p.shots.flatMap((s) => [s.refs.characterId, ...s.refs.with].filter((x): x is string => Boolean(x)))]);
  const actors = (await Promise.all([...ids].map((id) => readActor(id).catch(() => null)))).filter((a): a is Actor => Boolean(a));
  const locations = (await Promise.all(p.locations.map((x) => readLocation(x.locationId).catch(() => null)))).filter((l): l is Location => Boolean(l && l.plates.length));
  return { actors, locations };
}

export type KeyframePlan = {
  contract: string;
  resolved: ResolvedShot;
  route: KeyframeRoute & { why: string };
  /** The shot as it runs (routed recipe and characterId). */
  routed: Shot;
  references: ReferencePlan;
  caps: RecipeCapabilities;
  compiled: Compiled;
  recipe: { id: string; version: string; fingerprint: string };
  /** Patch values other than reference images and the run's seed / file prefix. */
  values: Record<string, unknown>;
  /** Non-image file inputs of the recipe (e.g. an inpaint mask): target key -> project file. */
  files: Array<[string, string]>;
  sourceHash: string;
};

const isFile = (v: unknown): v is { $file: string } => typeof v === "object" && v !== null && typeof (v as { $file?: unknown }).$file === "string";

/** The keyframe plan of a shot as it would run now. Throws when the shot has no keyframe recipe. */
export async function planKeyframe(p: Project, shot: Shot, facts: ResolveFacts): Promise<KeyframePlan> {
  const route = keyframeRoute(p, shot);
  let routed: Shot = { ...shot, recipe: { id: route.recipeId, inputs: route.inputs }, refs: { ...shot.refs, characterId: route.portraitActorId ?? (route.identityActorId ? null : shot.refs.characterId) } };
  const resolved = resolveShot(p, shot, facts);
  const available = await availableReferences(p, routed, resolved, facts);
  const picked = selectionFor(resolved, shot.references, available, shot.supplement ?? null, resolved.start.expression);
  const selection = picked.selection;
  const usable = selection.filter((w) => available.some((c) => c.source === w.source && (!w.id || c.id === w.id))).length + (available.some((c) => c.source === "recipe-input") ? 1 : 0);
  let why = route.rerouted ? "the actor lock is on: a person is never made by text-to-image" : "the shot's own recipe";
  // recipe choice from what the references need and what each recipe can take
  let recipeId = route.recipeId;
  if (QWEN.has(recipeId)) recipeId = usable >= 2 ? MULTIREF_RECIPE : PERSON_RECIPE;
  else if (usable > 0 && recipeCapabilities(recipeId).imageSlots.length === 0 && available.some((c) => c.canvasOk && selection.some((w) => w.source === c.source))) {
    recipeId = usable >= 2 ? MULTIREF_RECIPE : PERSON_RECIPE;
    why = "the shot has an approved set or scene image to build on, which the text-to-image recipe cannot take";
  }
  if (recipeId !== route.recipeId && QWEN.has(route.recipeId)) why = `${why}; ${recipeId === MULTIREF_RECIPE ? "two or more references go in" : "one reference goes in"}`;
  const caps = recipeCapabilities(recipeId);
  const kept = recipeInputsKept(recipeId, routed.recipe?.inputs ?? {}, p.format);
  routed = { ...routed, recipe: { id: recipeId, inputs: kept.inputs } };
  const references = planReferences(resolved, shot.references, available, caps, { supplement: shot.supplement ?? null, expression: resolved.start.expression });
  const compiled = compileShot(resolved, references, caps, null);
  const { manifest } = loadRecipe(recipeId);
  const values: Record<string, unknown> = {};
  const files: Array<[string, string]> = [];
  // Seed and image slots are filled by this plan. Remaining keys must be on the recipe.
  for (const [k, v] of Object.entries(routed.recipe!.inputs)) {
    if (!manifest.targets[k] || k === "seed" || /^image\d*$/.test(k)) continue;
    if (isFile(v)) files.push([k, v.$file]);
    else values[k] = v;
  }
  values.prompt = compiled.image;
  if (manifest.targets.negative) values.negative = compiled.negative;
  const sourceHash = keyframeSource({
    prompt: compiled.image,
    negative: manifest.targets.negative ? compiled.negative : "",
    recipe: recipeId,
    fingerprint: manifest.fingerprint,
    inputs: Object.fromEntries(Object.entries(values).filter(([k]) => k !== "prompt" && k !== "negative")),
    refs: [...references.slots.map((s) => `${s.key} ${s.source} ${s.id} ${s.sha256}`), ...files.map(([k, f]) => `${k} ${f}`)],
  });
  return { contract: contractRevision(p), resolved, route: { ...route, recipeId, why }, routed, references, caps, compiled, recipe: { id: manifest.id, version: manifest.version, fingerprint: manifest.fingerprint }, values, files, sourceHash };
}

export type ClipPlan = { contract: string; resolved: ResolvedShot; caps: RecipeCapabilities; compiled: Compiled; recipe: { id: string; version: string; fingerprint: string }; sourceHash: string };

/** The motion recipe a clip of this shot runs on. */
export function clipRecipeId(shot: Shot, override?: string): string {
  return shot.technique === "talking" ? getLipSyncEngine().recipeId : resolveBrollRecipe(override, shot.motionRecipeId);
}

/** The clip plan of a shot from this start image and audio (hashes; null when absent). */
export function planClip(p: Project, shot: Shot, facts: ResolveFacts, start: string | null, audio: string | null, override?: string): ClipPlan {
  const resolved = resolveShot(p, shot, facts);
  const id = clipRecipeId(shot, override);
  const caps = recipeCapabilities(id);
  const compiled = compileShot(resolved, null, null, caps);
  const { manifest } = loadRecipe(id);
  const sourceHash = clipSource({ motion: compiled.motion, negative: manifest.targets.negative ? compiled.negative : "", technique: shot.technique, durationS: resolved.clipS, movement: shot.movement, motionRecipe: id, start, audio });
  return { contract: contractRevision(p), resolved, caps, compiled, recipe: { id: manifest.id, version: manifest.version, fingerprint: manifest.fingerprint }, sourceHash };
}
