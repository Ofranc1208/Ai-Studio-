import type { Actor } from "./schema";
import { readActor, writeActor } from "./store";

export type ProfileFacts = { height: string; body: string; hair: string; eyes: string; skin: string; style: string; occupation: string };

const EMPTY: ProfileFacts = { height: "", body: "", hair: "", eyes: "", skin: "", style: "", occupation: "" };

/**
 * Facts already written in the portrait text, bio, or prompt. Empty when the
 * text does not say it. Ethnicity, age and gender are not copied into these fields.
 */
export function recordedProfile(actor: Pick<Actor, "appearance" | "casting">): ProfileFacts {
  const text = [actor.appearance, actor.casting.promptIdentity, actor.casting.bio].filter(Boolean).join("\n");
  const hair = /((?:long|short|cropped|shaved|bald|curly|straight|wavy|braided|black|brown|blonde|blond|gray|grey|red|dark|silver)[^,.\n]{0,50}hair[^,.\n]{0,60})/i.exec(text)?.[1]?.trim() ?? "";
  const skin = /((?:warm|cool|fair|deep|light|medium|olive|brown|tan|dark|pale|freckled)[^,.\n]{0,24}skin|natural unretouched skin)/i.exec(text)?.[1]?.trim() ?? "";
  const eyes = /((?:brown|blue|green|hazel|grey|gray|dark|amber)[^,.\n]{0,16}eyes)/i.exec(text)?.[1]?.trim() ?? "";
  const height = /(\d'\s?\d{1,2}"|\d+(?:\.\d+)?\s?(?:cm|ft)\b)/i.exec(text)?.[1]?.trim() ?? "";
  const body = /\b(slim build|slender|broad-shouldered|plus-size|petite|average build|muscular build)\b/i.exec(text)?.[1]?.trim() ?? "";
  const wearing = /wearing\s+([^.\n]{3,80})/i.exec(text)?.[1]?.trim() ?? "";
  const occupation = /^An?\s+([^.\n]{3,70}?)\s+who\b/i.exec(actor.casting.bio)?.[1]?.trim() ?? "";
  return { height, body, hair, eyes, skin, style: wearing, occupation };
}

/** Fill blank sheet fields from recordedProfile. A field that already has text is left as it is. */
export function mergeRecordedProfile(actor: Actor): { actor: Actor; filled: (keyof ProfileFacts)[] } {
  const found = recordedProfile(actor);
  const current = { ...EMPTY, ...actor.casting.profile };
  const filled: (keyof ProfileFacts)[] = [];
  const next = { ...current };
  for (const key of Object.keys(EMPTY) as (keyof ProfileFacts)[]) {
    if (!next[key] && found[key]) {
      next[key] = found[key];
      filled.push(key);
    }
  }
  if (!filled.length) return { actor, filled };
  return {
    filled,
    actor: { ...actor, casting: { ...actor.casting, profile: next }, updatedAt: new Date().toISOString() },
  };
}

export async function applyRecordedProfile(actorId: string): Promise<(keyof ProfileFacts)[]> {
  const actor = await readActor(actorId);
  const merged = mergeRecordedProfile(actor);
  if (merged.filled.length) await writeActor(merged.actor);
  return merged.filled;
}
