import path from "node:path";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { CROP_DETAIL_IDS, EXPRESSION_IDS, INTERACTION_IDS, PERFORMANCE_IDS } from "./packs";
import { recordedProfile } from "./profile-facts";
import type { Actor } from "./schema";
import { actorDir } from "./store";
import { currentVersion } from "./angles";

export type CastingProfile = {
  id: string;
  name: string;
  personality: string;
  appearance: { hair: string; eyes: string; skin: string; height: string; body: string; style: string };
  voice: string;
  packs: { expressions: string; performance: string; interactions: string; faceAndHair: string };
  suitability: { roles: string; formats: string; why: string; avoid: string; howToUse: string };
  /** Creative use only. Not a claim about a real person. */
  note: string;
};

function count(actor: Actor, pack: "expression" | "performance" | "interaction" | "detail", ids: readonly string[]): string {
  const have = ids.filter((id) => currentVersion(actor.packs?.[pack]?.[id])).length;
  return `${have}/${ids.length}`;
}

/** A casting profile from what the record already says. Empty fields stay empty. */
export function castingProfile(actor: Actor): CastingProfile {
  const facts = recordedProfile(actor);
  const profile = actor.casting.profile;
  return {
    id: actor.id,
    name: actor.displayName,
    personality: actor.personality || actor.casting.bio,
    appearance: {
      hair: profile.hair || facts.hair,
      eyes: profile.eyes || facts.eyes,
      skin: profile.skin || facts.skin,
      height: profile.height || facts.height,
      body: profile.body || facts.body,
      style: profile.style || facts.style,
    },
    voice: actor.casting.voice ? `${actor.casting.voice.voice}${actor.casting.voice.style ? ` — ${actor.casting.voice.style}` : ""}` : "",
    packs: {
      expressions: count(actor, "expression", EXPRESSION_IDS),
      performance: count(actor, "performance", PERFORMANCE_IDS),
      interactions: count(actor, "interaction", INTERACTION_IDS),
      faceAndHair: count(actor, "detail", CROP_DETAIL_IDS),
    },
    suitability: {
      roles: actor.casting.goodFor,
      formats: actor.casting.bestFormats.join(", "),
      why: actor.casting.why,
      avoid: actor.casting.avoid,
      howToUse: actor.casting.howToUse,
    },
    note: "Creative suitability from the existing record. Appearance is not a real personality or profession.",
  };
}

/** A sidecar beside actor.json, so a running generation pass cannot overwrite it. */
export async function writeCastingSidecar(actor: Actor): Promise<void> {
  await writeJsonAtomic(path.join(actorDir(actor.id), "casting.json"), { schema: "studio.casting-profile.v1", ...castingProfile(actor) });
}
