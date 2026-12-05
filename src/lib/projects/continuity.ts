/**
 * Continuity bible: what every shot is locked to before it is made, the way a
 * film production keeps a cast, wardrobe, props and sets list.
 *  - Actor: the one HARD lock. A shot with the actor lock on always renders
 *    through Qwen-Image-Edit-2511 with the actor's approved master portrait as
 *    image 1 (never text-to-image), and its still is checked against that
 *    portrait afterwards (identity-check.ts).
 *  - Wardrobe, set, props, lighting, camera and pose: easy per-shot swaps; the
 *    shot's tag strip shows them and the prompt builder writes them in.
 * Cast and sets reuse the project's `cast` (Actors library) and `locations`
 * (location library plates); wardrobe and props live in `project.continuity`.
 * Pure functions here; the loaders live in context.ts / generate.ts.
 */
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { castOf } from "./cast";
import type { Project, Shot } from "./schema";

/** The Qwen-Image-Edit recipes that take the actor portrait as image 1. */
export const PERSON_RECIPES = ["qwen-image-edit-2511-reference", "qwen-image-edit-2511-multiref"] as const;
export const PERSON_RECIPE = "qwen-image-edit-2511-reference";

type LockProject = Pick<Project, "cast" | "shots" | "continuity" | "locations">;
type LockShot = Pick<Shot, "id" | "technique" | "refs" | "lock" | "continuity" | "camera" | "recipe" | "imagePrompt">;

/** Shots the Director marked people-free ("people" in mustNotAppear) start with the actor lock off. */
const peopleFree = (s: Pick<Shot, "continuity">) => s.continuity.mustNotAppear.some((x) => /^(people|person|any people|no people)$/i.test(x.trim()));

/** Project default for the actor lock: on when the project has a cast, unless set. */
export function projectActorLock(p: Pick<Project, "cast" | "shots" | "continuity">): boolean {
  return p.continuity.actorLock ?? castOf(p).length > 0;
}

/** Is the actor lock on for this shot? Graphics never have an actor. */
export function actorLockOn(p: Pick<Project, "cast" | "shots" | "continuity">, s: Pick<Shot, "technique" | "lock" | "continuity">): boolean {
  if (s.technique === "graphic") return false;
  if (s.lock.actor !== null) return s.lock.actor;
  return projectActorLock(p) && !peopleFree(s);
}

/** The actor a locked shot shows: its own characterId, else the cast lead. */
export function lockedActorId(p: Pick<Project, "cast" | "shots" | "continuity">, s: Pick<Shot, "technique" | "lock" | "continuity" | "refs">): string | null {
  if (!actorLockOn(p, s)) return null;
  return s.refs.characterId ?? castOf(p)[0]?.actorId ?? null;
}

export type ShotLocks = {
  actor: { on: boolean; actorId: string | null };
  wardrobe: string;
  /** Location id, or null for "own scene / automatic". */
  setId: string | null;
  setAuto: boolean;
  props: { id: string; name: string; note: string; sheetFile?: string | null }[];
  lighting: string;
  camera: { size: string; angle: string; move: string };
  cameraStyle: "" | "handheld-selfie" | "tripod";
  pose: string;
};

/** Camera-style lines for the prompt. */
export const CAMERA_STYLE_LINE: Record<string, string> = {
  "handheld-selfie": "Handheld selfie from the phone's front camera at arm's length, eye level, natural slight handheld framing, the phone itself not visible.",
  tripod: "Locked-off tripod shot: steady, level framing.",
};
export const CAMERA_STYLE_LABEL: Record<string, string> = { "": "not set", "handheld-selfie": "handheld selfie", tripod: "tripod (locked-off)" };

/** The effective locks of a shot (project defaults filled in). */
export function shotLocks(p: LockProject, s: LockShot): ShotLocks {
  const on = actorLockOn(p, s);
  const actorId = on ? lockedActorId(p, s) : null;
  const all = p.continuity.props;
  const props = s.lock.props === null ? all : all.filter((x) => s.lock.props!.includes(x.id));
  const setAuto = s.lock.setId === null;
  return {
    actor: { on, actorId },
    wardrobe: on ? (s.lock.wardrobe ?? p.continuity.wardrobe) : "",
    setId: setAuto ? null : s.lock.setId || null,
    setAuto,
    props,
    lighting: s.lock.lighting,
    camera: s.camera,
    cameraStyle: s.lock.cameraStyle,
    pose: on ? s.lock.pose : "",
  };
}

/** Words that mean the picture has a person in it. */
const PERSON_WORDS = /\b(woman|women|man|men|person|people|actress|actor|presenter|girl|boy|lady|guy|she|her|he|his|him)\b/i;
/** A prompt that asks for a person (ignores "no people" / "without people"). */
export function describesPerson(prompt: string): boolean {
  const cleaned = prompt.replace(/\b(no|without|not any|zero|never)\s+(people|person|hands?|faces?|one)\b[^.]*/gi, "");
  return PERSON_WORDS.test(cleaned);
}

export type LockFacts = {
  /** Does the actor exist in the Actors library, with an approved master portrait file? */
  actor: (id: string) => { exists: boolean; portrait: boolean; approved: boolean };
};

/** Problems that block Regenerate. Empty = every lock this shot needs is saved and valid. */
export function lockIssues(p: LockProject, s: LockShot, facts: LockFacts): string[] {
  if (s.technique === "graphic" || !s.recipe) return [];
  const out: string[] = [];
  const L = shotLocks(p, s);
  if (L.actor.on) {
    if (!L.actor.actorId) out.push("Actor lock is on but the project has no cast: pick the actor on the Cast step, or untick the actor lock for this shot.");
    else {
      const a = facts.actor(L.actor.actorId);
      if (!a.exists) out.push(`Actor lock: ${L.actor.actorId} is not in the Actors library.`);
      else if (!a.portrait) out.push(`Actor lock: ${L.actor.actorId} has no master portrait; add one on the Actors page.`);
      else if (!a.approved) out.push(`Actor lock: ${L.actor.actorId}'s master portrait is not approved yet; approve it on the Actors page first.`);
    }
  } else if (s.technique === "talking") {
    out.push("A talking shot needs its actor: tick the actor lock.");
  } else if (describesPerson(s.imagePrompt) && !(s.recipe && (PERSON_RECIPES as readonly string[]).includes(s.recipe.id) && !s.refs.characterId)) {
    out.push("The prompt describes a person but the actor lock is off. Tick the actor lock so she is made from her approved portrait, or take the person out of the prompt.");
  }
  if (L.setId && !p.locations.some((l) => l.locationId === L.setId)) out.push(`Set "${L.setId}" is not one of this project's locations (Scenes step).`);
  if (s.lock.props) {
    const unknown = s.lock.props.filter((id) => !p.continuity.props.some((x) => x.id === id));
    if (unknown.length) out.push(`Unknown prop${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}.`);
  }
  return out;
}

export function assertLocks(p: LockProject, s: LockShot, facts: LockFacts): void {
  const issues = lockIssues(p, s, facts);
  if (issues.length) throw new StudioError("validation", `Shot ${s.id} can't be made yet: ${issues.join(" ")}`);
}

export type KeyframeRoute = {
  recipeId: string;
  inputs: Record<string, unknown>;
  /** Actor whose master portrait goes in as image 1 (null = keep the recipe's own image input). */
  portraitActorId: string | null;
  /** The actor the still must match (identity check), or null. */
  identityActorId: string | null;
  rerouted: boolean;
};

/**
 * Person-routing rule: a shot with the actor lock on renders through
 * Qwen-Image-Edit-2511 with the locked actor's portrait as image 1. It never
 * runs text-to-image for a person. A Qwen shot without its own characterId
 * whose image 1 is a project photo (an edit of an approved still of the same
 * actor) keeps that photo.
 */
export function keyframeRoute(p: LockProject, s: LockShot): KeyframeRoute {
  if (!s.recipe) throw new StudioError("validation", `Shot ${s.id} has no keyframe recipe.`);
  const L = shotLocks(p, s);
  if (!L.actor.on || !L.actor.actorId) return { recipeId: s.recipe.id, inputs: s.recipe.inputs, portraitActorId: s.refs.characterId && (PERSON_RECIPES as readonly string[]).includes(s.recipe.id) ? s.refs.characterId : null, identityActorId: null, rerouted: false };
  const isQwen = (PERSON_RECIPES as readonly string[]).includes(s.recipe.id);
  const hasImage = Object.prototype.hasOwnProperty.call(s.recipe.inputs, "image");
  if (isQwen && hasImage && !s.refs.characterId) return { recipeId: s.recipe.id, inputs: s.recipe.inputs, portraitActorId: null, identityActorId: L.actor.actorId, rerouted: false };
  if (isQwen && hasImage) return { recipeId: s.recipe.id, inputs: s.recipe.inputs, portraitActorId: L.actor.actorId, identityActorId: L.actor.actorId, rerouted: false };
  // text-to-image (or Qwen without an image) for a person: route to Qwen with the portrait; only seed carries over
  const inputs: Record<string, unknown> = { image: { $file: `refs/${L.actor.actorId}.png` } };
  if (typeof s.recipe.inputs.seed === "number") inputs.seed = s.recipe.inputs.seed;
  return { recipeId: PERSON_RECIPE, inputs, portraitActorId: L.actor.actorId, identityActorId: L.actor.actorId, rerouted: true };
}

export type LockActorInfo = { displayName: string; promptIdentity: string };
export type LockSetInfo = { id: string; displayName: string; lighting: string };

/** The shot prompt restates in words which reference parts must not change. */
/** Props that are packaging (have a cap and a label). */
const PACKAGING = /\b(bottles?|jars?|tubs?|tubes?|box(es)?|packs?|packets?|packag\w*|sachets?|cartons?|cans?)\b/i;

/** The first locked prop with a reference photo (sent as image 3 with the actor), or null. */
export function propSheet(L: Pick<ShotLocks, "props">): { name: string; file: string } | null {
  const p = L.props.find((x) => x.sheetFile);
  return p ? { name: p.name, file: p.sheetFile! } : null;
}

export function mustNotChange(L: Pick<ShotLocks, "actor" | "props" | "wardrobe">, hasActor: boolean): string {
  const parts = [
    L.actor.on && hasActor ? "the person's face, facial features, skin texture and marks such as moles, hairstyle and hair length, glasses and body build from image 1" : "",
    L.actor.on && L.wardrobe ? "the wardrobe as described" : "",
    // a cap and a label only for packaging: "do not change the pill's cap and label" told the model a pill was a bottle
    ...L.props.map((x) => `the ${x.name}: shape, size${PACKAGING.test(`${x.name} ${x.note}`) ? ", colour, cap and plain label" : " and colour"}`),
  ].filter(Boolean);
  return parts.length ? `Do not change: ${parts.join("; ")}.` : "";
}

/** The identity phrase without its clothing (wardrobe is its own, swappable lock). */
export function identityOnly(promptIdentity: string): string {
  return promptIdentity.replace(/,?\s*(wearing|dressed in|in a)\b[^,.]*/gi, "").replace(/\s*[.,]\s*$/, "").trim();
}

/** The lock lines the image prompt is built from (short; the shot's own text comes first). */
export function lockPromptLines(L: ShotLocks, actor: LockActorInfo | null, set: LockSetInfo | null): string {
  return [
    L.actor.on && actor ? `Image 1 is the approved portrait of ${actor.displayName}: keep this exact person, face, hair, glasses and build${actor.promptIdentity ? ` (${identityOnly(actor.promptIdentity)})` : ""}; this is the only person in the frame.` : "",
    L.wardrobe ? `Wardrobe: ${L.wardrobe}.` : "",
    set ? `Set: ${set.displayName}.` : "",
    L.props.length ? `Props: ${L.props.map((x) => (x.note ? `${x.name} (${x.note})` : x.name)).join("; ")}.` : "",
    // the prop's photo goes in as image 3 of the person recipe (generate.ts) so its shape is shown, not described
    L.actor.on && actor && propSheet(L) ? `Image 3 is a photo of the exact ${propSheet(L)!.name}: copy its shape, colour and proportions.` : "",
    L.lighting ? `Lighting: ${L.lighting}.` : set?.lighting ? `Lighting: ${set.lighting}` : "",
    L.camera.size || L.camera.angle ? `Camera: ${[L.camera.size, L.camera.angle].filter(Boolean).join(", ")}.` : "",
    L.cameraStyle ? CAMERA_STYLE_LINE[L.cameraStyle]! : "",
    L.pose ? `Pose: ${L.pose}.` : "",
    mustNotChange(L, Boolean(actor)),
  ].filter(Boolean).join(" ").replace(/\.\./g, ".").replace(/\s+/g, " ").trim();
}

/** Tag strip of a shot card (short labels; the UI renders them as chips). */
export type LockTag = { key: "actor" | "wardrobe" | "set" | "props" | "lighting" | "camera" | "pose"; label: string; value: string; missing: boolean };
export function lockTags(L: ShotLocks, names: { actor?: string | null; set?: string | null }): LockTag[] {
  return [
    { key: "actor", label: "Actor", value: L.actor.on ? (names.actor ?? L.actor.actorId ?? "none") : "off", missing: L.actor.on && !L.actor.actorId },
    { key: "wardrobe", label: "Wardrobe", value: L.actor.on ? L.wardrobe || "as portrait" : "—", missing: false },
    { key: "set", label: "Set", value: names.set ?? (L.setAuto ? "auto" : "own scene"), missing: false },
    { key: "props", label: "Props", value: L.props.length ? L.props.map((x) => x.name).join(", ") : "none", missing: false },
    { key: "lighting", label: "Light", value: L.lighting || "set default", missing: false },
    { key: "camera", label: "Camera", value: [L.camera.size, L.camera.angle, L.cameraStyle ? CAMERA_STYLE_LABEL[L.cameraStyle] : ""].filter(Boolean).join(", ") || "not set", missing: !L.camera.size && !L.camera.angle },
    { key: "pose", label: "Pose", value: L.actor.on ? L.pose || "free" : "—", missing: false },
  ];
}

/** The continuity block for LLM writers: the cast is locked, everything else is per-shot. */
export function continuityWriterBlock(p: LockProject): string {
  const lock = projectActorLock(p);
  const props = p.continuity.props;
  return [
    "CONTINUITY LOCKS (saved on the project; every prompt is built from them)",
    lock ? "- Actor: the cast actor is locked; the studio renders them from their approved portrait. Describe pose and action, never their face, hair or body." : "- Actor lock off by default: shots have no person unless a shot turns the lock on.",
    p.continuity.wardrobe ? `- Wardrobe (default): ${p.continuity.wardrobe}.` : "",
    props.length ? `- Props: ${props.map((x) => `${x.name}${x.note ? ` (${x.note})` : ""}`).join("; ")}.` : "",
    "- For each shot give a CAMERA size and angle, a camera style (handheld selfie from the front camera, or locked-off tripod), and for shots with the actor a POSE (how they stand and face camera); keep them the same when a shot is remade.",
    "- In each image prompt, say in words which reference parts must not change (face, moles, hair, glasses; the product's shape, cap and label).",
  ].filter(Boolean).join("\n");
}

/** Body for PATCH /api/projects/[id]/continuity. */
export const ContinuityPatchSchema = z
  .object({
    actorLock: z.boolean().nullable(),
    wardrobe: z.string().max(400),
    props: z.array(z.object({ id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), name: z.string().min(1).max(80), note: z.string().max(400).default(""), sheetFile: z.string().max(300).nullable().default(null) })).max(20),
    castSheets: z.record(z.object({ file: z.string().max(300).nullable().default(null), note: z.string().max(400).default("") })),
  })
  .partial()
  .strict();

/** Body for the shot's `lock` (PATCH /api/projects/[id]/shots/[shotId]). */
export const ShotLockPatchSchema = z
  .object({
    actor: z.boolean().nullable(),
    wardrobe: z.string().max(400).nullable(),
    setId: z.string().max(80).nullable(),
    props: z.array(z.string().max(80)).max(20).nullable(),
    lighting: z.string().max(300),
    pose: z.string().max(300),
    cameraStyle: z.enum(["", "handheld-selfie", "tripod"]),
  })
  .partial()
  .strict();
