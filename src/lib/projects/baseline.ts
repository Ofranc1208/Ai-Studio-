/**
 * Generated vs edited, and stale media. Pure; no I/O.
 *
 * - The Director import stores its values for DIRECTOR_FIELDS on the shot
 *   (`shot.director.fields`). A field is "edited" when the current value
 *   differs; each field can be reset. Re-importing keeps edited fields and
 *   refreshes the rest (pattern from MarketMonth's generatedBaseline +
 *   durableEdits, re-implemented here).
 * - Every keyframe candidate and clip take records `sourceHash`, the hash of
 *   everything it was made from (production/plan.ts computes it, at generation
 *   and later, with the same code): the final compiled prompt (which carries the
 *   locks, wardrobe, props, set, camera and MUST lists), the negative, the
 *   recipe and its fingerprint, the inputs, and the identity of each reference
 *   (master portrait, angle versions, prop sheet, start image, audio). When any
 *   of those change, the media is stale (pattern from MarketMonth's
 *   scene-source-revision / asset-stale-rules).
 */
import { sha256 } from "@/lib/media/hash";
import { DIRECTOR_FIELDS, type DirectorField, type Shot, type Take } from "./schema";

/** Stable JSON: object keys sorted, so equal values hash equally. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

const same = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

export function directorFieldsOf(shot: Pick<Shot, DirectorField>): Record<DirectorField, unknown> {
  return Object.fromEntries(DIRECTOR_FIELDS.map((f) => [f, structuredClone(shot[f])])) as Record<DirectorField, unknown>;
}

/** Fields whose current value differs from the Director's. Empty for hand-made shots. */
export function editedFields(shot: Shot): DirectorField[] {
  if (!shot.director) return [];
  return DIRECTOR_FIELDS.filter((f) => f in shot.director!.fields && !same(shot[f], shot.director!.fields[f]));
}

/** Put the Director's value back for the given fields. Unknown or absent fields are refused. */
export function resetFields(shot: Shot, fields: string[]): Shot {
  if (!shot.director) throw new Error(`Shot ${shot.id} has no Director values to reset to.`);
  const next = { ...shot } as Record<string, unknown>;
  for (const f of fields) {
    if (!(DIRECTOR_FIELDS as readonly string[]).includes(f) || !(f in shot.director.fields)) throw new Error(`Shot ${shot.id}: no Director value for "${f}".`);
    next[f] = structuredClone(shot.director.fields[f]);
  }
  return next as Shot;
}

/**
 * Re-import: fields the owner edited keep the edit; untouched fields take the
 * new Director value. The new Director values become the baseline.
 */
export function mergeDirector(current: Shot, incoming: Record<DirectorField, unknown>, at: string): { shot: Shot; kept: DirectorField[] } {
  const edited = new Set(editedFields(current));
  const next = { ...current } as Record<string, unknown>;
  const kept: DirectorField[] = [];
  for (const f of DIRECTOR_FIELDS) {
    if (edited.has(f) && !same(current[f], incoming[f])) kept.push(f);
    else next[f] = structuredClone(incoming[f]);
  }
  return { shot: { ...(next as Shot), director: { at, fields: structuredClone(incoming) } }, kept };
}

// ------------------------------------------------------------------ staleness

/** Source hashes carry this prefix; a hash without it was made before full source tracking (D13). */
const SOURCE_V = "v2:";

/** What a keyframe is made from. The seed is excluded: a new seed is a new version, not a stale one. */
export type KeyframeSourceInput = { prompt: string; negative: string; recipe: string; fingerprint: string; inputs: Record<string, unknown>; refs: string[] };
export const keyframeSource = (i: KeyframeSourceInput): string => SOURCE_V + sha256(stableJson(i));

/** What a clip is made from: final motion prompt, negative, technique, duration, movement, motion recipe, and the exact start image and audio. */
export type ClipSourceInput = { motion: string; negative: string; technique: string; durationS: number; movement: string; motionRecipe: string | null; start: string | null; audio: string | null };
export const clipSource = (i: ClipSourceInput): string => SOURCE_V + sha256(stableJson(i));

export type Freshness = "fresh" | "stale" | "unknown";

/**
 * A candidate against what the shot would make now (`current`: null when that cannot be worked
 * out, e.g. a missing actor). A hash made before full source tracking cannot vouch for the locks
 * or references: it is "unknown", or "stale" when its stored prompt text already differs.
 */
export function candidateFreshness(shot: Pick<Shot, "imagePrompt">, c: Take, current: string | null): Freshness {
  if (!c.sourceHash) return "unknown"; // an attached or owner-supplied file, a text card, or a very old record
  if (c.sourceHash.startsWith(SOURCE_V)) return current === null ? "unknown" : c.sourceHash === current ? "fresh" : "stale";
  return c.note && c.note !== shot.imagePrompt ? "stale" : "unknown";
}

export function takeFreshness(t: Take, current: string | null): Freshness {
  if (!t.sourceHash?.startsWith(SOURCE_V) || current === null) return "unknown";
  return t.sourceHash === current ? "fresh" : "stale";
}
