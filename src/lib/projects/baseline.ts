/**
 * Generated vs edited, and stale media. Pure; no I/O.
 *
 * - The Director import stores its values for DIRECTOR_FIELDS on the shot
 *   (`shot.director.fields`). A field is "edited" when the current value
 *   differs; each field can be reset. Re-importing keeps edited fields and
 *   refreshes the rest (pattern from MarketMonth's generatedBaseline +
 *   durableEdits, re-implemented here).
 * - Every keyframe candidate and clip take records `sourceHash`, the hash of
 *   the shot inputs it was made from. When those inputs change (prompt,
 *   recipe, start image), the media is stale (pattern from MarketMonth's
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

/** What a keyframe is made from. The seed is excluded: a new seed is a new version, not a stale one. */
export function keyframeSource(shot: Shot): string {
  const inputs = Object.fromEntries(Object.entries(shot.recipe?.inputs ?? {}).filter(([k]) => k !== "seed"));
  return sha256(stableJson({ prompt: shot.imagePrompt, negative: shot.negativePrompt, recipe: shot.recipe?.id ?? null, inputs }));
}

/** What a clip is made from: motion prompt, negative, technique, duration, and the exact start image and audio. */
export function clipSource(shot: Shot, startSha: string | null, audioSha: string | null): string {
  return sha256(stableJson({ motion: shot.motionPrompt, negative: shot.negativePrompt, technique: shot.technique, durationS: shot.durationS, start: startSha, audio: audioSha }));
}

export type Freshness = "fresh" | "stale" | "unknown";

/** Candidates without a hash (made before this existed) fall back to their stored prompt text. */
export function candidateFreshness(shot: Shot, c: Take): Freshness {
  if (c.recipeId === null && c.sourceHash === null) return "unknown"; // an attached file, not generated here
  if (c.sourceHash) return c.sourceHash === keyframeSource(shot) ? "fresh" : "stale";
  return c.note ? (c.note === shot.imagePrompt ? "fresh" : "stale") : "unknown";
}

export function takeFreshness(shot: Shot, t: Take, startSha: string | null, audioSha: string | null): Freshness {
  if (!t.sourceHash) return "unknown";
  return t.sourceHash === clipSource(shot, startSha, audioSha) ? "fresh" : "stale";
}
