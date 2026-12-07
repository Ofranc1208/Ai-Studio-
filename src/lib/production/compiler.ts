/**
 * The one prompt compiler. Image and motion prompts come from the same resolved shot
 * (resolve.ts) and the same reference plan (references.ts); it is model-aware (what the recipe
 * can take, capabilities.ts) and never story-specific. Each prompt is a list of labelled sections
 * so the Generation Inspector can show where every sentence came from, and every automatic change
 * to the writers' words is listed in `notes` (nothing is rewritten silently).
 *
 *  image  - the first frame: the shot's own words, the start state, who and what is in it, wardrobe,
 *           prop placement, the set, light and camera, and what each reference image is for.
 *  motion - what happens: the shot's own motion words, the action from start to end, the emotional
 *           change, the camera move, and what must hold; not a repeat of every visual detail.
 */
import type { RecipeCapabilities } from "./capabilities";
import type { AssignedSlot, ReferencePlan } from "./references";
import type { ResolvedShot } from "./resolve";

export type Section = { label: string; text: string };
export type Compiled = {
  image: string;
  motion: string;
  /** The negative as composed (shot negative, MUST NOT APPEAR, text bans). */
  negative: string;
  imageSections: Section[];
  motionSections: Section[];
  /** Is the composed negative used by the image / motion recipe, and can it steer it? */
  negativeUse: { image: RecipeCapabilities["negative"] | "n/a"; motion: RecipeCapabilities["negative"] | "n/a" };
  notes: string[];
};

/** Image models write garbled letters on clothing: a model-capability rule for stills with a person, never a wardrobe choice. */
export const CLOTHING_TEXT = "No printed text, letters or logos on clothing.";
/** Video models paint gibberish letters when asked for words; these go only in the negative. */
export const NO_TEXT_NEGATIVE = "subtitles, captions, text overlay, watermark, gibberish letters, misspelled words, extra words, logos, printed shirt";
export const CAMERA_STYLE_LINE: Record<string, string> = {
  "handheld-selfie": "Handheld selfie from the phone's front camera at arm's length, eye level, natural slight handheld framing, the phone itself not visible.",
  tripod: "Locked-off tripod shot: steady, level framing.",
};

/** One negative from its parts: comma-separated terms, each once (first spelling kept). */
export function negativeTerms(parts: string[]): string {
  const seen = new Set<string>();
  return parts.flatMap((x) => x.split(",")).map((t) => t.trim()).filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).join(", ");
}

/**
 * Motion text without quoted dialogue or requests for written words: a video model paints the
 * words it is asked for (the voice track carries dialogue). Returns what was removed.
 */
export function motionWithoutText(prompt: string): { text: string; removed: string[] } {
  const removed: string[] = [];
  const unquoted = prompt.replace(/\s*[:,]?\s*(“[^”]*”|"[^"]*")/g, (m) => { removed.push(m.trim()); return "."; }).replace(/\.{2,}/g, ".");
  const kept = unquoted.split(/(?<=[.!?])\s+/).filter((x) => {
    const asks = /\b(text|caption|subtitle|overlay|lettering|typography|words?|line [a-z0-9-]+|LINE\s+\S+|on-screen)\b/i.test(x);
    if (asks) removed.push(x.trim());
    return !asks;
  });
  return { text: kept.join(" ").trim(), removed };
}

const sentence = (x: string) => (x.trim() ? `${x.trim().replace(/[.;,\s]+$/, "")}.` : "");
const join = (xs: string[]) => xs.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
const has = (text: string, part: string) => Boolean(part) && text.toLowerCase().includes(part.toLowerCase());
const imageSlotNumber = (key: string): number => (key === "image" ? 1 : Number(/^image(\d+)$/.exec(key)?.[1] ?? 0));
/** Scene opening pose/blocking only when this shot has no start action or positions of its own (or inherited). */
const ownStartPose = (r: ResolvedShot): boolean => Boolean(r.start.action || r.start.positions);

/** What one assigned reference image is for, in the words the edit model reads. */
function referenceLine(slot: AssignedSlot, n: number, r: ResolvedShot): string {
  const who = r.cast.find((c) => c.actorId === slot.id);
  switch (slot.source) {
    case "actor-master":
      return who?.lead
        ? `Image ${n} is the approved portrait of ${who.name}: keep this exact person${who.identity ? ` (${who.identity})` : ""}; ${who.name} appears once.`
        : `Image ${n} is the approved portrait of ${who?.name ?? slot.id}, who is also in the frame: keep that exact person.`;
    case "actor-angle": return `Image ${n} is another approved view of the same person (${slot.label}).`;
    case "wardrobe": return `Image ${n} shows the clothing they wear in this scene; dress them in it.`;
    case "prop": return `Image ${n} shows the exact ${r.props.find((p) => p.id === slot.id)?.name ?? slot.id} for its shape and colour only; its size in this shot follows the description, not the photo.`;
    case "location-plate": return `Image ${n} is the empty set: place the action in this room, keeping its layout, furniture and light.`;
    case "scene-master": return `Image ${n} is this scene's established frame: keep its set, light, wardrobe and props; use the camera position described here, not image ${n}'s.`;
    case "previous-shot": return `Image ${n} is the previous shot: keep the same set, wardrobe and props; this is a new camera set-up.`;
    case "recipe-input": return `Image ${n} is the image to edit.`;
    default: return "";
  }
}

function stateLine(label: string, s: ResolvedShot["start"], r: ResolvedShot): string {
  const props = s.props.map((x) => { const p = r.props.find((y) => y.id === x.id); return x.where ? `the ${p?.name ?? x.id} ${x.where}` : ""; }).filter(Boolean);
  return join([s.action ? `${label}: ${sentence(s.action)}` : "", s.positions ? sentence(s.positions) : "", s.expression ? `Expression: ${sentence(s.expression)}` : "", props.length ? sentence(`Props: ${props.join("; ")}`) : ""]);
}

/** Compile the prompts of one shot. `image`/`motion` capabilities are null when that step has no recipe. */
export function compileShot(r: ResolvedShot, refs: ReferencePlan | null, imageCaps: RecipeCapabilities | null, motionCaps: RecipeCapabilities | null): Compiled {
  const notes: string[] = [];
  const lead = r.cast.find((c) => c.lead) ?? null;
  const slots = refs?.slots.filter((s) => s.source !== "repeat") ?? [];
  const refLines = slots.map((s) => referenceLine(s, imageSlotNumber(s.key) || caps(imageCaps).indexOf(s.key) + 1, r)).filter(Boolean);
  const actorRefs = slots.some((s) => s.source === "actor-master" || s.source === "actor-angle");
  const negative = negativeTerms([r.text.negative, ...r.mustNotAppear, NO_TEXT_NEGATIVE]);
  const imageNegative = imageCaps?.negative ?? "n/a";

  // ---------------------------------------------------------------- image (first frame)
  const wardrobe = r.cast.filter((c) => c.wardrobe.value).map((c) => (c.lead && actorRefs ? `Wardrobe: ${c.wardrobe.value}; dress ${c.name} in this, not in the clothing of the reference images.` : `${r.cast.length > 1 ? `${c.name} wears` : "Wardrobe:"} ${sentence(c.wardrobe.value)}`));
  const others = r.cast.filter((c) => !c.lead).map((c) => (slots.some((s) => s.source === "actor-master" && s.id === c.actorId) ? "" : `Also in frame: ${c.name}${c.identity ? ` (${c.identity})` : ""}.`));
  const setParts = [
    r.location ? `Setting: ${r.location.name}. ${r.location.layout}` : "",
    r.setting ? sentence(r.setting) : "",
    r.location?.palette ? `Palette: ${sentence(r.location.palette)}` : "",
    r.timeOfDay ? `Time: ${sentence(r.timeOfDay)}` : "",
    r.environment ? sentence(r.environment) : "",
    r.blocking && !ownStartPose(r) ? `Blocking: ${sentence(r.blocking)}` : "",
    r.location?.watchOut ? `Avoid in this set: ${sentence(r.location.watchOut)}` : "",
  ];
  const props = r.props.map((p) => `${p.name}${p.note ? ` (${p.note})` : ""}${p.start ? `, ${p.start}` : ""}`);
  const identityHold = [lead && r.actorLock && slots.some((s) => s.source === "actor-master" && s.id === lead.actorId) ? "the person's face, facial features, skin texture and marks such as moles, hairstyle, hair length and body build" : "", ...r.props.map((p) => `the ${p.name}'s shape and colour`)].filter(Boolean);
  const mustNotInImage = r.mustNotAppear.length && imageNegative !== "applied";
  if (r.mustNotAppear.length && imageNegative === "applied") notes.push("MUST NOT APPEAR goes to the image negative (the recipe applies it), not into the positive prompt, where naming a thing can draw it.");
  if (mustNotInImage) notes.push(`MUST NOT APPEAR is written into the image prompt because this recipe's negative is "${imageNegative}" (untested whether the model obeys it there).`);
  const imageSections: Section[] = [
    { label: "Shot", text: r.text.image.trim() },
    { label: "Start state", text: stateLine("At the first frame", r.start, r) },
    { label: "Must keep", text: r.mustKeep.length ? `Must keep: ${r.mustKeep.join("; ")}.` : "" },
    { label: "Must not appear", text: mustNotInImage ? `Must not appear: ${r.mustNotAppear.join("; ")}.` : "" },
    { label: "References", text: join(refLines) },
    { label: "Cast", text: join([...wardrobe, ...others, ...r.cast.map((c) => (c.appearance ? `${c.name}: ${sentence(c.appearance)}` : "")), lead && !ownStartPose(r) && lead.position ? `${lead.name}: ${sentence(lead.position)}` : ""]) },
    { label: "Props", text: props.length ? `Props: ${props.join("; ")}.` : "" },
    { label: "Set", text: join(setParts) },
    { label: "Light", text: r.lighting.value ? `Lighting: ${sentence(r.lighting.value)}` : "" },
    { label: "Camera", text: join([r.camera.size || r.camera.angle ? `Camera: ${[r.camera.size, r.camera.angle].filter(Boolean).join(", ")}.` : "", r.location?.angleGuide ? sentence(r.location.angleGuide) : "", r.camera.style ? CAMERA_STYLE_LINE[r.camera.style] ?? "" : ""]) },
    { label: "Pose", text: r.pose ? `Pose: ${sentence(r.pose)}` : "" },
    { label: "Hold", text: identityHold.length ? `Do not change: ${identityHold.join("; ")}.` : "" },
    { label: "Model rule", text: r.cast.length ? CLOTHING_TEXT : "" },
  ].filter((s) => s.text);
  if (r.inherited.length) notes.push(`Start state ${r.inherited.join(", ")} carried over from the end of shot ${r.previous?.shotId}.`);

  // ---------------------------------------------------------------- motion (what happens)
  const own = motionWithoutText(r.text.motion);
  if (own.removed.length) notes.push(`Removed from the motion prompt (a video model paints asked-for words; the voice track carries dialogue): ${own.removed.map((x) => `"${x}"`).join(", ")}.`);
  const endProps = r.props.filter((p) => p.end && p.end !== p.start).map((p) => `the ${p.name} ${p.end}`);
  const progression = r.start.action && r.end.action && r.start.action !== r.end.action ? `From ${r.start.action.replace(/[.\s]+$/, "")} to ${r.end.action.replace(/[.\s]+$/, "")}.` : "";
  const emotion = r.start.expression && r.end.expression && r.start.expression !== r.end.expression ? `Expression changes from ${r.start.expression.replace(/[.\s]+$/, "")} to ${r.end.expression.replace(/[.\s]+$/, "")}.` : "";
  const ending = join([r.end.action && !progression ? `It ends: ${sentence(r.end.action)}` : "", r.end.positions ? `Ending positions: ${sentence(r.end.positions)}` : "", endProps.length ? `By the end: ${endProps.join("; ")}.` : ""]);
  const motionSections: Section[] = [
    { label: "Shot", text: own.text },
    { label: "Action", text: progression },
    { label: "Performance", text: join([r.performance ? `Performance: ${sentence(r.performance)}` : "", emotion]) },
    { label: "Camera move", text: r.camera.move && !has(own.text, r.camera.move) ? `Camera: ${sentence(r.camera.move)}` : "" },
    { label: "Ending", text: ending },
    { label: "Must keep", text: r.mustKeep.length ? `Must keep: ${r.mustKeep.join("; ")}.` : "" },
    { label: "Set", text: join([r.location ? `Set: ${r.location.name}.` : "", r.location?.watchOut ? `Avoid: ${sentence(r.location.watchOut)}` : ""]) },
    { label: "Framing", text: r.technique === "talking" ? "The speaker's head and shoulders stay fully in frame the whole time." : "" },
  ].filter((s) => s.text);
  if (r.mustNotAppear.length && motionCaps) notes.push(`MUST NOT APPEAR is kept out of the motion prompt (a video model cannot negate); the motion negative is "${motionCaps.negative}".`);

  const render = (xs: Section[], shotText: string) => (shotText ? `${xs[0]!.text}\n\n${join(xs.slice(1).map((s) => s.text))}`.trim() : "");
  return {
    image: render(imageSections, r.text.image.trim()),
    motion: render(motionSections, own.text),
    negative,
    imageSections,
    motionSections,
    negativeUse: { image: imageNegative, motion: motionCaps?.negative ?? "n/a" },
    notes,
  };
}

const caps = (c: RecipeCapabilities | null): string[] => c?.imageSlots.map((s) => s.key) ?? [];
