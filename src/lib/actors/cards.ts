import { approvalAuthority, effectiveApproval } from "@/lib/quality/approval";
import { actorCapabilities, primaryVoice } from "./capabilities";
import { actorReferencePins } from "./approval";
import { angleStatus, currentVersion } from "./angles";
import { EXPRESSION_IDS, GENERATED_DETAIL_IDS, INTERACTION_IDS, OUTFIT_KITS, PACK_LABEL, PERFORMANCE_IDS, type PackName } from "./packs";
import { ANGLES, ANGLE_LABEL, FORMAT_LABEL, type Actor } from "./schema";
import type { ActorCardData } from "./card-types";

const REF_GROUPS: { id: PackName; label: string; ids: readonly string[] }[] = [
  { id: "expression", label: "Expressions", ids: EXPRESSION_IDS },
  { id: "performance", label: "Performance", ids: PERFORMANCE_IDS },
  { id: "interaction", label: "Interactions", ids: INTERACTION_IDS },
  { id: "detail", label: "Three-quarter back", ids: GENERATED_DETAIL_IDS },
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

/** Everything an actor tile shows (portrait, sample clip, voice, approvals, identity and evidence). */
export async function actorCard(a: Actor): Promise<ActorCardData> {
  const eff = effectiveApproval(a.approval, await actorReferencePins(a)).status;
  const voice = await primaryVoice(a);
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
    portrait: a.references.masterPortrait ? media(a.references.masterPortrait) : null,
    sample: a.sample ? media(a.sample.file) : null,
    voice: voice ? { id: voice.id, name: voice.name, wordsPerMinute: voice.wordsPerMinute, approved: voice.approved } : null,
    status: eff === "approved" ? "approved" : eff === "rejected" ? "rejected" : eff === "invalidated" ? "stale" : eff === "draft" ? "draft" : "pending",
    authority: approvalAuthority(a.approval),
    angles,
    angleTotal: ANGLES.length,
    identity: a.identity,
    formats: a.casting.formats.map((f) => FORMAT_LABEL[f]),
    potentialRoles: a.casting.potentialRoles,
    direction: a.casting.direction,
    avoid: a.casting.avoid,
    tags: a.casting.tags,
    bestSettings: a.casting.bestSettings,
    limitations: a.limitations.map((l) => `${l.ref}: ${l.note}`),
    capabilities: await actorCapabilities(a),
    looks,
    refs: REF_GROUPS.map((g) => refGroup(a, g.id, g.id === "outfit" ? "Fitted looks" : g.label, g.id === "outfit" ? Object.keys(a.packs?.outfit ?? {}) : g.ids, media)),
  };
}
