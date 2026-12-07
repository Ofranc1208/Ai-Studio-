/**
 * Production context: what every writer, storyboard and shot prompt is told
 * automatically, from the project's brand profile, cast and chosen locations.
 * The pure builders are separate from the loader so they are easy to test.
 */
import { ANGLE_LABEL as ACTOR_ANGLE_LABEL, type Actor } from "@/lib/actors/schema";
import { readActor } from "@/lib/actors/store";
import { brandRulesText, type BrandProfile } from "@/lib/brands/brands";
import { readBrandProfile } from "@/lib/brands/store";
import { locationBrief } from "@/lib/locations/brief";
import { ANGLE_LABEL as LOCATION_ANGLE_LABEL } from "@/lib/locations/schema";
import { readLocation, type Location } from "@/lib/locations/store";
import { castOf } from "./cast";
import { continuityWriterBlock, directorLines, lockPromptLines, shotLocks } from "./continuity";
import type { Project, Shot } from "./schema";

/** `lockProject` (when loaded from a project) turns on the continuity locks in every prompt (continuity.ts). */
export type ProductionContext = { brand: BrandProfile | null; actors: Actor[]; locations: Location[]; topic?: string; lockProject?: Pick<Project, "cast" | "shots" | "continuity" | "locations"> };

/** Approved, current reference angles of an actor (labels). */
export function approvedActorAngles(a: Actor): string[] {
  return Object.entries(a.angles)
    .filter(([, r]) => r && r.current !== null && r.approval.status === "approved")
    .map(([k]) => ACTOR_ANGLE_LABEL[k as keyof typeof ACTOR_ANGLE_LABEL] ?? k);
}

/** Everything a writer needs to know about one cast member. */
export function actorNotes(a: Actor, role = ""): string {
  const c = a.casting;
  const angles = approvedActorAngles(a);
  return [
    `ACTOR: ${a.displayName} (id ${a.id})${role ? `, role: ${role}` : ""}${c.vibe ? `. Vibe: ${c.vibe}` : ""}.`,
    c.promptIdentity && `Identity (for image prompts): ${c.promptIdentity}`,
    c.howToUse && `How to use: ${c.howToUse}`,
    c.avoid && `Avoid: ${c.avoid}`,
    c.bestSettings.length ? `Best settings: ${c.bestSettings.join(", ")}.` : "",
    `Approved angles: ${["Master portrait", ...angles].join(", ")}.`,
    c.voice ? `Voice: ${c.voice.voice} (${c.voice.provider})${c.voice.style ? `, ${c.voice.style}` : ""}.` : "",
  ].filter(Boolean).join("\n");
}

/** Full text block for LLM prompts (story writer, storyboard, suggestions). */
export function writerContext(ctx: ProductionContext, roles: Record<string, string> = {}): string {
  return [
    ctx.brand ? `BRAND RULES (follow exactly)\n${brandRulesText(ctx.brand)}` : "",
    ctx.actors.length ? `CAST (the first actor leads; write only for these people)\nFor every shot with a cast member write CHARACTER: <their id>. Their approved master portrait is attached by the studio automatically: in a REFERENCE field write exactly "file refs/<their id>.png" (a placeholder the studio replaces), never a note.\n${ctx.actors.map((a) => actorNotes(a, roles[a.id] ?? "")).join("\n\n")}` : "",
    ctx.lockProject ? continuityWriterBlock(ctx.lockProject) : "",
    ctx.locations.length ? `LOCATIONS (set every shot in one of these; the first is the main set; only use the listed angles)\n${ctx.locations.map((l) => locationBrief(l)).join("\n\n")}` : "",
    "PACING: no single EDIT cut longer than the production's MAX CUT (3 s for Shorts); the limit is per cut, not per scene, source clip or narration, and the voice runs on across cuts. Write the narration as natural, complete spoken sentences in plain conversational American English (usually 6 to 14 words each), one sentence per LINE, never fragments and never one long paragraph. Read every line aloud in your head: it must sound like a real person talking. A talking shot's source clip may carry several lines (keep it to about 9 seconds, the clip length the talking recipe handles well); the EDIT splits it into cuts within MAX CUT on phrase boundaries, with B-roll over the speaker's continuing voice. When an approved voice take exists, its real duration decides the timing; word counts are only an estimate.",
  ].filter(Boolean).join("\n\n");
}

/** The project set a shot is in: only the one its lock names (Director SET or the lock form); none otherwise. */
export function locationForShot(ctx: ProductionContext, shot: { lock?: Pick<Shot["lock"], "setId"> }): Location | null {
  const id = shot.lock?.setId;
  return id ? ctx.locations.find((l) => l.profile.id === id) ?? null : null;
}

const ANGLE_WORDS: Record<string, string[]> = {
  master_wide: ["wide", "establish"], front: ["front", "straight on"], side: ["side view", "from the side", "profile"], left45: ["45° left", "left 45", "three-quarter left"], right45: ["45° right", "right 45", "three-quarter right"],
  reverse: ["reverse", "over the shoulder"], medium: ["medium"], detail: ["detail", "close-up", "close up", "insert"], low: ["low angle"], high: ["high angle", "overhead"], evening: ["evening", "night"],
};

/** The set's approved plate angle that matches the shot's explicit camera fields (size and angle; never the prose), or null. */
function angleFor(l: Location, shot: Pick<Shot, "camera">): string | null {
  const want = `${shot.camera.size} ${shot.camera.angle}`.toLowerCase();
  const hit = l.plates.find((p) => (ANGLE_WORDS[p.angle] ?? [(LOCATION_ANGLE_LABEL[p.angle] ?? p.angle).toLowerCase()]).some((w) => want.includes(w)));
  return hit ? hit.angle : null;
}

/** Image models write garbled letters on clothing: a model-capability rule for stills with a person, never a wardrobe choice. */
export const CLOTHING_TEXT = "No printed text, letters or logos on clothing.";

/** Compact context for an image prompt: the set and the person. Kept short so the image model still reads the shot text first. */
export function shotContext(ctx: ProductionContext, shot: Pick<Shot, "refs" | "camera"> & { lock?: Pick<Shot["lock"], "setId"> }, opts: { identityInLocks?: boolean } = {}): string {
  const l = locationForShot(ctx, shot);
  const actor = shot.refs.characterId ? ctx.actors.find((a) => a.id === shot.refs.characterId) : null;
  const p = l?.profile;
  const angle = l ? angleFor(l, shot) : null;
  const guideKey = angle === "master_wide" ? "wide" : angle;
  return [
    p ? `Setting: ${p.displayName}. ${p.layoutNote} Lighting: ${p.lighting}${p.palette ? ` Palette: ${p.palette}.` : ""}` : "",
    p && guideKey && p.angleGuide[guideKey] ? `Camera: ${p.angleGuide[guideKey]}` : "",
    p?.watchOut ? `Avoid in this set: ${p.watchOut}` : "",
    // with continuity locks the identity (without clothing) and wardrobe are already written by the lock lines
    actor?.casting.promptIdentity && !opts.identityInLocks ? `Person: ${actor.casting.promptIdentity}` : "",
    // casting.avoid is a casting note (which ads to put this actor in), never an image instruction
    actor ? CLOTHING_TEXT : "",
  ].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** The prompt sent to the engine: the shot's own text, then the context once (never doubled). */
export function withShotContext(prompt: string, context: string): string {
  // plain sentences, no "[Context]" tag: the model reads every word it is given
  // already added (or an old prompt saved with the former "[Context]" tag): never twice
  if (!context || prompt.includes(context) || prompt.includes("[Context]")) return prompt;
  return `${prompt.trim()}\n\n${context}`;
}

/** Load brand, cast and locations for a project. Missing records are skipped, never fatal. */
export async function loadProductionContext(p: Pick<Project, "brandId" | "cast" | "shots" | "locations"> & { brief?: { topic?: string }; continuity?: Project["continuity"] }): Promise<ProductionContext> {
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const actors = (await Promise.all(castOf(p).map((c) => readActor(c.actorId).catch(() => null)))).filter((a): a is Actor => Boolean(a));
  const locations = (await Promise.all((p.locations ?? []).map((x) => readLocation(x.locationId).catch(() => null)))).filter((l): l is Location => Boolean(l && l.plates.length));
  const lockProject = p.continuity ? { cast: p.cast, shots: p.shots, continuity: p.continuity, locations: p.locations ?? [] } : undefined;
  return { brand, actors, locations, topic: p.brief?.topic?.trim() || undefined, lockProject };
}

/** Short context for video motion prompts: only what keeps the clip in character and on set. */
export function motionContext(ctx: ProductionContext, shot: { lock?: Pick<Shot["lock"], "setId"> }): string {
  const l = locationForShot(ctx, shot);
  // no clothing-text rule here: it does nothing for motion (printed shirts are banned in the negative prompt)
  return [l ? `Set: ${l.profile.displayName}.` : "", l?.profile.watchOut ? `Avoid: ${l.profile.watchOut}` : ""].filter(Boolean).join(" ").trim();
}

export type EnginePrompts = { image: string; motion: string; negative?: string };

/** The image and motion prompts the engine gets for a shot (stored shot text stays as written). */
export function enginePrompts(ctx: ProductionContext, raw: Shot): EnginePrompts {
  // continuity locks: the shot is read as having exactly its locked actor (or none), set and props
  const L = ctx.lockProject ? shotLocks(ctx.lockProject, raw) : null;
  const shot: Shot = L ? { ...raw, refs: { ...raw.refs, characterId: L.actor.actorId } } : raw;
  const actor = L?.actor.actorId ? ctx.actors.find((a) => a.id === L.actor.actorId) ?? null : null;
  const director = { mustKeep: shot.continuity.mustKeep, mustNotAppear: shot.continuity.mustNotAppear };
  // the set itself is written by shotContext (Setting: ...), so it is not repeated here
  const locks = L ? lockPromptLines(L, actor ? { displayName: actor.displayName, promptIdentity: actor.casting.promptIdentity } : null, null) : "";
  // Only the automatic set text is filtered for model tells; the owner's and the Director's words go in as written.
  const auto = stillContext(shotContext(ctx, shot, { identityInLocks: Boolean(L?.actor.on && actor) }));
  const image = shot.imagePrompt ? withShotContext(shot.imagePrompt, [directorLines(director, "image"), locks, auto].filter(Boolean).join(" ")) : shot.imagePrompt;
  // the video model can't negate: "no subtitles" in the positive prompt painted subtitles, so text bans and MUST NOT APPEAR live only in the negative
  const own = stripTextAsks(shot.motionPrompt);
  const framed = shot.technique === "talking" ? talkingFrame(own) : own;
  const motion = shot.motionPrompt ? withShotContext(framed, [directorLines(director, "motion"), motionContext(ctx, shot)].filter(Boolean).join(" ")) : shot.motionPrompt;
  return { image, motion, negative: [shot.negativePrompt, ...director.mustNotAppear, NO_TEXT_NEGATIVE].filter(Boolean).join(", ") };
}

/**
 * Still-model tells from review: a named brand in the prompt gets printed on
 * the packaging, and haze or a cup in the set text becomes rising steam. Drop
 * those words from the context (naming "steam" at all invites it).
 */
export function stillContext(context: string): string {
  return context
    .replace(/Brand look \([^)]*\)/g, "Brand look")
    .split(/(?<=[.!?])\s+/)
    .filter((x) => !/\b(haze|hazy|dust|steam|smoke|vapou?r|mist|fog)\b/i.test(x))
    .join(" ")
    .replace(/,?\s*(and\s+)?an?\s+(small\s+)?(ceramic\s+|coffee\s+|tea\s+)?(cup|mug)\b/gi, "")
    .trim();
}

/** The supplement a topic is about, as printed on its label ("MAGNESIUM"), or null. Used only by the still check until it judges against the shot's own props (Phase 1 D). */
export function productName(topic: string | undefined): string | null {
  const m = (topic ?? "").match(/\b(magnesium|vitamin\s+(?:b12|b6|[a-e]\d?)|omega[\s-]?3|probiotics?|collagen|melatonin|creatine|zinc|iron|ashwagandha)\b/i);
  return m ? m[1]!.replace(/\s+/g, " ").toUpperCase() : null;
}

/** Talking clips pushed in until the face left the frame: keep the speaker framed (the Director's own camera words stay as written). */
export function talkingFrame(prompt: string): string {
  return `${prompt} The speaker's head and shoulders stay fully in frame the whole time.`.trim();
}

/** Video models paint gibberish letters when a prompt mentions words, lines, captions or overlays. */
export const NO_TEXT = "No text, no subtitles, no captions, no letters, no logos anywhere in the frame.";
/** The product's own name label is wanted; everything else that reads as text is not. */
export const NO_TEXT_NEGATIVE = "subtitles, captions, text overlay, watermark, gibberish letters, misspelled words, extra words, logos, printed shirt";
/** Drop motion-prompt sentences that ask for words, captions, overlays or dialogue text. */
export function stripTextAsks(prompt: string): string {
  return prompt
    // quoted dialogue makes the video model paint the words; the voice track carries them
    .replace(/\s*[:,]?\s*(\u201c[^\u201d]*\u201d|"[^"]*")/g, ".")
    .replace(/\.{2,}/g, ".")
    .split(/(?<=[.!?])\s+/)
    .filter((x) => !/\b(text|caption|subtitle|overlay|lettering|typography|words?|line [a-z0-9-]+|LINE\s+\S+|on-screen)\b/i.test(x))
    .join(" ")
    .trim();
}
