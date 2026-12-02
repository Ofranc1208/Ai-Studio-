import { effectiveApproval } from "@/lib/quality/approval";
import { readVoice } from "@/lib/voices/store";
import { actorReferencePins } from "./approval";
import { angleStatus } from "./angles";
import { ANGLES, type Actor } from "./schema";
import type { ActorCardData } from "@/components/actor-card";

/** Everything an actor tile shows (portrait, sample clip, voice, master and angle approval). */
export async function actorCard(a: Actor): Promise<ActorCardData> {
  const eff = effectiveApproval(a.approval, await actorReferencePins(a)).status;
  const voiceId = a.references.voiceProfile;
  const voice = voiceId ? await readVoice(voiceId).catch(() => null) : null;
  const angles = (await Promise.all(ANGLES.map((x) => angleStatus(a, x)))).filter((s) => s.state === "approved").length;
  return {
    id: a.id,
    name: a.displayName,
    portrait: a.references.masterPortrait ? `/api/actors/${a.id}/media/${a.references.masterPortrait}` : null,
    sample: a.sample ? `/api/actors/${a.id}/media/${a.sample.file}` : null,
    voice: voice ? { id: voice.id, name: voice.displayName } : voiceId ? { id: voiceId, name: voiceId } : null,
    status: eff === "approved" ? "approved" : eff === "rejected" ? "rejected" : eff === "invalidated" ? "stale" : eff === "draft" ? "draft" : "pending",
    angles,
    angleTotal: ANGLES.length,
    appearance: a.appearance,
    goodFor: a.casting.goodFor,
    tags: a.casting.tags,
    voiceRec: a.casting.voice ? `${a.casting.voice.voice}${a.casting.voice.style ? ` (${a.casting.voice.style.split(/[,;.]/)[0]!.trim()})` : ""}` : null,
  };
}
