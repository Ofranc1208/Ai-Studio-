import { effectiveApproval } from "@/lib/quality/approval";
import { readVoice } from "@/lib/voices/store";
import { actorReferencePins } from "./approval";
import { angleStatus, currentVersion } from "./angles";
import { CROP_DETAIL_IDS, EXPRESSION_IDS, GENERATED_DETAIL_IDS, INTERACTION_IDS, OUTFIT_KITS, PACK_LABEL, PERFORMANCE_IDS, type PackName } from "./packs";
import { ANGLES, ANGLE_LABEL, type Actor } from "./schema";
import type { ActorCardData } from "./card-types";

const REF_GROUPS: { id: PackName; label: string; ids: readonly string[] }[] = [
  { id: "expression", label: "Expressions", ids: EXPRESSION_IDS },
  { id: "performance", label: "Performance", ids: PERFORMANCE_IDS },
  { id: "interaction", label: "Interactions", ids: INTERACTION_IDS },
  { id: "detail", label: "Face and hair", ids: [...CROP_DETAIL_IDS, ...GENERATED_DETAIL_IDS] },
  { id: "outfit", label: "Wardrobe", ids: Object.values(OUTFIT_KITS).flatMap((kit) => kit.map((item) => item.id)) },
];

function refGroup(a: Actor, pack: PackName, label: string, ids: readonly string[], media: (file: string) => string) {
  const items = ids.flatMap((id) => {
    const rec = a.packs?.[pack]?.[id];
    const v = currentVersion(rec);
    return v ? [{ angle: id, label: PACK_LABEL[id] ?? id, src: media(v.file), approved: rec?.approval.status === "approved", stale: false }] : [];
  });
  const pending = ids.filter((id) => {
    const rec = a.packs?.[pack]?.[id];
    return currentVersion(rec) && rec?.approval.status !== "approved";
  }).length;
  return { id: pack, label, have: items.length, total: ids.length, pending, items };
}

/** Everything an actor tile shows (portrait, sample clip, voice, master and angle approval). */
export async function actorCard(a: Actor): Promise<ActorCardData> {
  const eff = effectiveApproval(a.approval, await actorReferencePins(a)).status;
  const voiceId = a.references.voiceProfile;
  const voice = voiceId ? await readVoice(voiceId).catch(() => null) : null;
  const states = await Promise.all(ANGLES.map((x) => angleStatus(a, x)));
  const angles = states.filter((s) => s.state === "approved").length;
  const media = (f: string) => `/api/actors/${a.id}/media/${f}`;
  const looks = ANGLES.flatMap((x, i) => {
    const v = currentVersion(a.angles[x]);
    return v ? [{ angle: x, label: ANGLE_LABEL[x], src: media(v.file), approved: states[i]!.state === "approved", stale: states[i]!.state === "stale" }] : [];
  });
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
    why: a.casting.why,
    howToUse: a.casting.howToUse,
    avoid: a.casting.avoid,
    bestSettings: a.casting.bestSettings,
    tags: a.casting.tags,
    bio: a.casting.bio,
    vibe: a.casting.vibe,
    bestFormats: a.casting.bestFormats,
    ageRange: a.casting.ageRange,
    gender: a.casting.gender,
    ethnicity: a.casting.ethnicity,
    personality: a.personality,
    profile: a.casting.profile,
    voiceStyle: a.casting.voice?.style ?? "",
    looks,
    refs: REF_GROUPS.map((g) => refGroup(a, g.id, g.id === "outfit" ? "Fitted looks" : g.label, g.id === "outfit" ? Object.keys(a.packs?.outfit ?? {}) : g.ids, media)),
    voiceRec: a.casting.voice ? `${a.casting.voice.voice}${a.casting.voice.style ? ` (${a.casting.voice.style.split(/[,;.]/)[0]!.trim()})` : ""}` : null,
  };
}
