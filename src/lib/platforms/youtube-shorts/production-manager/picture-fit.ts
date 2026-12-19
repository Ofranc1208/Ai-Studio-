/**
 * Lettering and reference-slot decisions for one picture.
 * Purpose: say whether a reference fits, and which lettering path is supported.
 * Inputs: the picture text, the framing, and the planned slots.
 * Outputs: a blocker sentence, or a note that the place stays in the prompt.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: the still coordinator and the picture inspection.
 * Must not: invent a workflow or reorder image slots.
 * Tests: prep.test.ts.
 */
import { quotedText, type PictureInput } from "./requirements";

export type LabelBox = { xFrac: number; yFrac: number; wFrac: number; hFrac: number };
export type LetterMode = "none" | "card" | "flat" | "perspective";

const PERSPECTIVE = /\b(angled|angle|perspective|partially|partial|obscured|rotated|turned away|side view)\b/i;
const CARD = /\b(card|title|caption)\b/i;
const CLOTHING = /\b(coat|shirt|jacket|dress|wearing|glasses|wardrobe|trousers|sleeve)\b/i;

/** Two people when the sentence names two identities. Clothing joined by "and" stays one description. */
export function peopleIn(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(/\band\b/i).map((part) => part.trim()).filter((part) => part.length >= 12);
  if (parts.length >= 2 && parts.every((part) => !CLOTHING.test(part))) return parts;
  return [trimmed];
}

export function letteringMode(picture: Pick<PictureInput, "person" | "place" | "object" | "framing">): LetterMode {
  const quoted = quotedText(`${picture.object} ${picture.person} ${picture.place}`);
  if (!quoted) return "none";
  if (PERSPECTIVE.test(`${picture.object} ${picture.framing}`)) return "perspective";
  const physical = /\b(jar|bottle|label|box|cup|package|sign)\b/i.test(picture.object) && !CARD.test(picture.object);
  if (!physical && !picture.person.trim() && !picture.place.trim()) return "card";
  return "flat";
}

export function labelDrawArgs(input: { text: string; box: LabelBox; width: number; height: number; font: string; source: string; dest: string }): string[] {
  const x = Math.round(input.width * input.box.xFrac);
  const y = Math.round(input.height * input.box.yFrac);
  const font = input.font.replace(/\\/g, "/").replace(/:/g, "\\:");
  const text = input.text.replace(/'/g, "’");
  const filter = `drawtext=fontfile='${font}':expansion=none:text='${text}':fontsize=${Math.max(16, Math.round(input.height * 0.035))}:fontcolor=white:x=${x}:y=${y}:box=1:boxcolor=black@0.45:boxborderw=8`;
  return ["-y", "-i", input.source, "-vf", filter, input.dest];
}

export type RequiredRef = { source: string; id: string };

/** Image files this picture must actually pass to the recipe. A close shot keeps the place in the prompt. */
export function requiredImages(picture: Pick<PictureInput, "framing">, shot: { refs: { characterId: string | null }; lock: { setId: string | null; wardrobe: string | null; props: string[] | null } }): RequiredRef[] {
  const required: RequiredRef[] = [];
  if (shot.refs.characterId) required.push({ source: "actor-master", id: shot.refs.characterId });
  if (shot.lock.wardrobe) required.push({ source: "wardrobe", id: shot.lock.wardrobe });
  for (const id of shot.lock.props ?? []) required.push({ source: "prop", id });
  const wide = /\bwide\b/i.test(picture.framing);
  if (shot.lock.setId && (wide || !shot.refs.characterId)) required.push({ source: "location-plate", id: shot.lock.setId });
  return required;
}

export function placePromptNote(picture: Pick<PictureInput, "place" | "framing" | "person">): string | null {
  if (!picture.place.trim() || !picture.person.trim() || /\bwide\b/i.test(picture.framing)) return null;
  return "The place stays in the prompt on this close shot. This recipe does not receive the plate.";
}

export function missingRequiredSlots(input: { recipeId: string; required: RequiredRef[]; slots: Array<{ source: string; id: string }>; dropped: Array<{ source: string; id: string; why: string }> }): string | null {
  for (const ref of input.required) {
    const placed = ref.source === "location-plate"
      ? input.slots.some((slot) => slot.source === "location-plate")
      : input.slots.some((slot) => slot.source === ref.source && slot.id === ref.id);
    if (placed) continue;
    const dropped = input.dropped.find((item) => item.source === ref.source && item.id === ref.id);
    const why = dropped ? ` (${dropped.why})` : "";
    return `${input.recipeId} cannot take ${ref.source} ${ref.id}${why}. Nothing was generated.`;
  }
  return null;
}
