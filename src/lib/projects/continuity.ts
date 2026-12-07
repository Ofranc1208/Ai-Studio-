/**
 * Continuity bible: what every shot is locked to before it is made, the way a
 * film production keeps a cast, wardrobe, props and sets list.
 *  - Actor: the one HARD lock. A shot's cast is its own CHARACTER (Director
 *    field, refs.characterId) or an explicit owner tick; a shot without one has
 *    no cast member. A locked shot renders through Qwen-Image-Edit-2511 with the
 *    actor's approved master portrait as image 1 (never text-to-image).
 *  - Wardrobe, set, props, lighting, camera and pose: per-shot values from the
 *    Director paste or the shot's lock form. Props and sets are only what the
 *    shot names; nothing is added by default.
 *  - MUST KEEP / MUST NOT APPEAR (shot.continuity) reach the prompt, the
 *    negative and the checks; a contradiction with a lock blocks Regenerate.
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

/** Is the actor lock on for this shot? The owner's tick wins; otherwise on exactly when the shot names its CHARACTER. Graphics never have an actor. */
export function actorLockOn(s: Pick<Shot, "technique" | "lock" | "refs">): boolean {
  if (s.technique === "graphic") return false;
  if (s.lock.actor !== null) return s.lock.actor;
  return Boolean(s.refs.characterId);
}

/** The actor a locked shot shows: its own characterId; with an explicit owner tick and no CHARACTER, the cast lead. */
export function lockedActorId(p: Pick<Project, "cast" | "shots">, s: Pick<Shot, "technique" | "lock" | "refs">): string | null {
  if (!actorLockOn(s)) return null;
  return s.refs.characterId ?? castOf(p)[0]?.actorId ?? null;
}

export type ShotLocks = {
  actor: { on: boolean; actorId: string | null };
  wardrobe: string;
  /** Location id, or null when the shot names no project set. */
  setId: string | null;
  props: { id: string; name: string; note: string; sheetFile?: string | null }[];
  lighting: string;
  camera: { size: string; angle: string; move: string };
  cameraStyle: "" | "handheld-selfie" | "tripod";
  pose: string;
  /** The Director's MUST KEEP and MUST NOT APPEAR for this shot. */
  mustKeep: string[];
  mustNotAppear: string[];
};

/** Camera-style lines for the prompt. */
export const CAMERA_STYLE_LINE: Record<string, string> = {
  "handheld-selfie": "Handheld selfie from the phone's front camera at arm's length, eye level, natural slight handheld framing, the phone itself not visible.",
  tripod: "Locked-off tripod shot: steady, level framing.",
};
export const CAMERA_STYLE_LABEL: Record<string, string> = { "": "not set", "handheld-selfie": "handheld selfie", tripod: "tripod (locked-off)" };

/** The effective locks of a shot. Props are only the ones the shot names; the set only the one it names. */
export function shotLocks(p: LockProject, s: LockShot): ShotLocks {
  const on = actorLockOn(s);
  const actorId = on ? lockedActorId(p, s) : null;
  const named = s.lock.props ?? [];
  return {
    actor: { on, actorId },
    wardrobe: on ? (s.lock.wardrobe ?? p.continuity.wardrobe) : "",
    setId: s.lock.setId || null,
    props: p.continuity.props.filter((x) => named.includes(x.id)),
    lighting: s.lock.lighting,
    camera: s.camera,
    cameraStyle: s.lock.cameraStyle,
    pose: on ? s.lock.pose : "",
    mustKeep: s.continuity.mustKeep,
    mustNotAppear: s.continuity.mustNotAppear,
  };
}

const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const singular = (x: string) => x.replace(/s$/, "");
const NO_PEOPLE = /^(no )?(people|persons?|anyone|any people|humans?|faces?)$/;

/** Director instructions that contradict the shot's own locks (each one blocks Regenerate until the owner settles it). */
export function continuityConflicts(L: ShotLocks): string[] {
  const out: string[] = [];
  const never = L.mustNotAppear.map(norm).filter(Boolean);
  if (L.actor.on && never.some((x) => NO_PEOPLE.test(x))) out.push(`MUST NOT APPEAR excludes people, but the actor lock is on (${L.actor.actorId ?? "no actor"}): remove one of them.`);
  for (const prop of L.props) {
    const names = [norm(prop.name), norm(prop.id.replace(/-/g, " "))];
    const hit = never.find((x) => names.some((n) => n === x || singular(n) === singular(x) || n.endsWith(` ${singular(x)}`) || n.endsWith(` ${x}`)));
    if (hit) out.push(`MUST NOT APPEAR lists "${hit}", but the shot locks the prop ${prop.name}: remove one of them.`);
  }
  const keep = new Set(L.mustKeep.map(norm));
  for (const x of never) if (keep.has(x)) out.push(`"${x}" is in both MUST KEEP and MUST NOT APPEAR.`);
  return out;
}

export type LockFacts = {
  /** Does the actor exist in the Actors library, with an approved master portrait file? */
  actor: (id: string) => { exists: boolean; portrait: boolean; approved: boolean };
};

/** Plan problems of a shot's locks, without the Actors library: no actor, unknown set or props, contradictions. Shown at Director import and on the card. */
export function lockPlanIssues(p: LockProject, s: LockShot): string[] {
  if (s.technique === "graphic") return [];
  const out: string[] = [];
  const L = shotLocks(p, s);
  if (L.actor.on && !L.actor.actorId) out.push("Actor lock is on but the project has no cast: pick the actor on the Cast step, or untick the actor lock for this shot.");
  if (!L.actor.on && s.technique === "talking") out.push("A talking shot needs its actor: set its CHARACTER or tick the actor lock.");
  if (L.setId && !p.locations.some((l) => l.locationId === L.setId)) out.push(`Set "${L.setId}" is not one of this project's locations (Scenes step).`);
  const unknown = (s.lock.props ?? []).filter((id) => !p.continuity.props.some((x) => x.id === id));
  if (unknown.length) out.push(`Unknown prop${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}.`);
  out.push(...continuityConflicts(L));
  return out;
}

/** Problems that block Regenerate. Empty = every lock this shot needs is saved, valid and consistent. */
export function lockIssues(p: LockProject, s: LockShot, facts: LockFacts): string[] {
  if (s.technique === "graphic" || !s.recipe) return [];
  const out = lockPlanIssues(p, s);
  const actorId = lockedActorId(p, s);
  if (actorId) {
    const a = facts.actor(actorId);
    if (!a.exists) out.unshift(`Actor lock: ${actorId} is not in the Actors library.`);
    else if (!a.portrait) out.unshift(`Actor lock: ${actorId} has no master portrait; add one on the Actors page.`);
    else if (!a.approved) out.unshift(`Actor lock: ${actorId}'s master portrait is not approved yet; approve it on the Actors page first.`);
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

/** The first locked prop with a reference photo (sent as image 3 with the actor), or null. Only props the shot names are locked. */
export function propSheet(L: Pick<ShotLocks, "props">): { name: string; file: string } | null {
  const p = L.props.find((x) => x.sheetFile);
  return p ? { name: p.name, file: p.sheetFile! } : null;
}

/** What the reference images fix: the person's permanent identity and the locked props. Clothing and accessories are per shot, not identity. */
export function mustNotChange(L: Pick<ShotLocks, "actor" | "props">, hasActor: boolean): string {
  const parts = [
    L.actor.on && hasActor ? "the person's face, facial features, skin texture and marks such as moles, hairstyle, hair length and body build from image 1" : "",
    ...L.props.map((x) => `the ${x.name}'s shape and colour`),
  ].filter(Boolean);
  return parts.length ? `Do not change: ${parts.join("; ")}.` : "";
}

/** Clothing and accessories in an identity phrase: they change per shot (wardrobe), so they are not identity. */
const CHANGEABLE = /\b(wearing|dressed|outfit|shirt|sweater|jumper|jacket|coat|dress|hoodie|t-shirt|blouse|glasses|spectacles|sunglasses|earrings?|necklace|bracelet|watch|hat|cap|scarf|jewel\w*)\b/i;

/** The identity phrase without clothing or accessories (wardrobe is its own, per-shot lock). */
export function identityOnly(promptIdentity: string): string {
  return promptIdentity
    .split(/[,;]/)
    .map((x) => x.trim().replace(/\.$/, ""))
    .filter((x) => x && !CHANGEABLE.test(x))
    .join(", ");
}

/** The lock lines the image prompt is built from (short; the shot's own text comes first). */
export function lockPromptLines(L: ShotLocks, actor: LockActorInfo | null, set: LockSetInfo | null): string {
  const sheet = propSheet(L);
  const identity = actor?.promptIdentity ? identityOnly(actor.promptIdentity) : "";
  return [
    L.actor.on && actor ? `Image 1 is the approved portrait of ${actor.displayName}: keep this exact person${identity ? ` (${identity})` : ""}; ${actor.displayName} appears once.` : "",
    // every reference wears the portrait's clothes: the shot's wardrobe replaces them (wardrobe references are a later phase)
    L.actor.on && actor && L.wardrobe ? `Wardrobe: ${L.wardrobe}; dress them in this, not in the clothing of the reference images.` : L.wardrobe ? `Wardrobe: ${L.wardrobe}.` : "",
    set ? `Set: ${set.displayName}.` : "",
    L.props.length ? `Props: ${L.props.map((x) => (x.note ? `${x.name} (${x.note})` : x.name)).join("; ")}.` : "",
    // the prop's photo goes in as image 3 of the person recipe (generate.ts); its size comes from the words, not the photo (a macro photo made pills huge)
    L.actor.on && actor && sheet ? `Image 3 shows the exact ${sheet.name} for its shape and colour only; its size in this shot follows the description, not the photo.` : "",
    L.lighting ? `Lighting: ${L.lighting}.` : set?.lighting ? `Lighting: ${set.lighting}` : "",
    L.camera.size || L.camera.angle ? `Camera: ${[L.camera.size, L.camera.angle].filter(Boolean).join(", ")}.` : "",
    L.cameraStyle ? CAMERA_STYLE_LINE[L.cameraStyle]! : "",
    L.pose ? `Pose: ${L.pose}.` : "",
    mustNotChange(L, Boolean(actor)),
  ].filter(Boolean).join(" ").replace(/\.\./g, ".").replace(/\s+/g, " ").trim();
}

/** The Director's MUST KEEP / MUST NOT APPEAR as prompt lines. The image model follows instructions; the video model cannot negate, so motion gets only MUST KEEP (MUST NOT APPEAR goes to the negative). */
export function directorLines(L: Pick<ShotLocks, "mustKeep" | "mustNotAppear">, target: "image" | "motion"): string {
  return [
    L.mustKeep.length ? `Must keep: ${L.mustKeep.join("; ")}.` : "",
    target === "image" && L.mustNotAppear.length ? `Must not appear: ${L.mustNotAppear.join("; ")}.` : "",
  ].filter(Boolean).join(" ").replace(/\.\./g, ".");
}

/** Tag strip of a shot card (short labels; the UI renders them as chips). */
export type LockTag = { key: "actor" | "wardrobe" | "set" | "props" | "lighting" | "camera" | "pose"; label: string; value: string; missing: boolean };
export function lockTags(L: ShotLocks, names: { actor?: string | null; set?: string | null }): LockTag[] {
  return [
    { key: "actor", label: "Actor", value: L.actor.on ? (names.actor ?? L.actor.actorId ?? "none") : "off", missing: L.actor.on && !L.actor.actorId },
    { key: "wardrobe", label: "Wardrobe", value: L.actor.on ? L.wardrobe || "as portrait" : "—", missing: false },
    { key: "set", label: "Set", value: names.set ?? "none", missing: false },
    { key: "props", label: "Props", value: L.props.length ? L.props.map((x) => x.name).join(", ") : "none", missing: false },
    { key: "lighting", label: "Light", value: L.lighting || "set default", missing: false },
    { key: "camera", label: "Camera", value: [L.camera.size, L.camera.angle, L.cameraStyle ? CAMERA_STYLE_LABEL[L.cameraStyle] : ""].filter(Boolean).join(", ") || "not set", missing: !L.camera.size && !L.camera.angle },
    { key: "pose", label: "Pose", value: L.actor.on ? L.pose || "free" : "—", missing: false },
  ];
}

/** The continuity block for LLM writers: each shot names its own cast, props, wardrobe and set. */
export function continuityWriterBlock(p: LockProject): string {
  const props = p.continuity.props;
  return [
    "CONTINUITY LOCKS (saved on the project; every prompt is built from them)",
    "- Cast: a shot's CHARACTER is the only cast member in it; the studio renders them from their approved portrait. A shot without CHARACTER has no cast member. Describe pose and action, never their face, hair or body.",
    p.continuity.wardrobe ? `- Wardrobe (default for cast shots): ${p.continuity.wardrobe}. Give a shot its own WARDROBE when it differs (night, outdoors, another day).` : "- Give each cast shot a WARDROBE (clothing and accessories such as glasses); the identity references do not decide clothing.",
    props.length ? `- Props (a shot shows only the props named in its PROPS field, by id; none otherwise): ${props.map((x) => `${x.id} = ${x.name}${x.note ? ` (${x.note})` : ""}`).join("; ")}.` : "",
    "- For each shot give FRAMING and ANGLE, a CAMERA STYLE when it matters (handheld selfie or tripod), and for cast shots a POSE.",
    "- Put what must stay the same in MUST KEEP and what must not be in the frame in MUST NOT APPEAR; never contradict the shot's own CHARACTER or PROPS.",
  ].filter(Boolean).join("\n");
}

/** Body for PATCH /api/projects/[id]/continuity. */
export const ContinuityPatchSchema = z
  .object({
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
