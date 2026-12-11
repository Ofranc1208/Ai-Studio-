/**
 * What an actor has shown, at which level of evidence. Derived from the actor record, its
 * approvals and its voice profiles each time; nothing here is stored.
 *
 * Levels, strongest first:
 *  - demonstrated: an approved clip shows it (today only the neutral talking sample)
 *  - still: an approved still shows it; a still never proves the same thing in video
 *  - provisional: a still exists but nobody has approved it
 *  - untested: nothing shows it; untested is not incapable
 *  - limitation: a known defect makes the asset unfit for that use
 *  - failed: the owner (or a delegated reviewer) rejected the evidence
 */
import path from "node:path";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { approvalAuthority, effectiveApproval } from "@/lib/quality/approval";
import { VOICE_PROFILE_PIN, voiceProfilePin } from "@/lib/voices/approval";
import { readVoice } from "@/lib/voices/store";
import type { VoiceProfile } from "@/lib/voices/schema";
import { angleStatus, currentVersion } from "./angles";
import { approvedPackTiles, EXPRESSION_IDS, INTERACTION_IDS, PACK_LABEL, PERFORMANCE_IDS } from "./packs";
import { ANGLES, ANGLE_LABEL, FORMAT_LABEL, type Actor, type AngleRecord } from "./schema";
import { actorDir } from "./store";

export type EvidenceLevel = "demonstrated" | "still" | "provisional" | "untested" | "limitation" | "failed";
export type Capability = { ref: string; label: string; level: EvidenceLevel; note?: string };

/** The limitation recorded for one asset ref, if any. */
export function limitationOf(actor: Pick<Actor, "limitations">, ref: string) {
  return actor.limitations.find((l) => l.ref === ref) ?? null;
}

/** True when a recorded limitation says never to use this asset as a reference. */
export function avoided(actor: Pick<Actor, "limitations">, ref: string): boolean {
  return actor.limitations.some((l) => l.ref === ref && l.avoidUse);
}

function tileLevel(rec: AngleRecord | undefined, approved: boolean): EvidenceLevel {
  if (!rec || !currentVersion(rec)) return "untested";
  if (approved) return "still";
  return rec.approval.status === "rejected" && approvalAuthority(rec.approval) !== "automated" ? "failed" : "provisional";
}

/** Every capability with its evidence level. */
export async function actorCapabilities(actor: Actor): Promise<Capability[]> {
  const out: Capability[] = [];
  const add = (ref: string, label: string, level: EvidenceLevel) => {
    const lim = limitationOf(actor, ref);
    out.push(lim?.avoidUse ? { ref, label, level: "limitation", note: lim.note } : lim ? { ref, label, level, note: lim.note } : { ref, label, level });
  };
  for (const angle of ANGLES) {
    const st = await angleStatus(actor, angle);
    add(`angle:${angle}`, `${ANGLE_LABEL[angle]} view`, st.state === "approved" ? "still" : st.state === "rejected" ? "failed" : st.state === "missing" ? "untested" : "provisional");
  }
  // approvedPackTiles also refuses a still made from an earlier master or changed since approval
  const approved = new Set((await approvedPackTiles(actor)).map((t) => `${t.pack}:${t.id}`));
  for (const [pack, ids] of [["expression", EXPRESSION_IDS], ["performance", PERFORMANCE_IDS], ["interaction", INTERACTION_IDS]] as const) {
    for (const id of ids) add(`${pack}:${id}`, PACK_LABEL[id] ?? id, tileLevel(actor.packs[pack][id], approved.has(`${pack}:${id}`)));
  }
  const sample = actor.sample;
  if (!sample) add("sample", "Talking to camera on video", "untested");
  else {
    const sha = await sha256FileOrMissing(path.join(actorDir(actor.id), sample.file));
    const status = sample.review ? effectiveApproval(sample.review, { "actor.sample": sha }).status : "pending_review";
    add("sample", "Talking to camera on video (one neutral line)", status === "approved" ? "demonstrated" : status === "rejected" ? "failed" : "provisional");
  }
  return out;
}

export type VoiceSummary = { id: string; name: string; approved: boolean; speaker: string; engine: string; wordsPerMinute: number | null; medianPitchHz: number | null };

export function voiceSummary(voice: VoiceProfile): VoiceSummary {
  const m = voice.measurements[voice.measurements.length - 1];
  return {
    id: voice.id,
    name: voice.displayName,
    approved: effectiveApproval(voice.approval, { [VOICE_PROFILE_PIN]: voiceProfilePin(voice) }).status === "approved",
    speaker: voice.characteristics.speaker,
    engine: voice.engine.provider ?? voice.engine.id,
    wordsPerMinute: m?.wordsPerMinute ?? null,
    medianPitchHz: m?.medianPitchHz ?? null,
  };
}

/** The actor's primary voice, summarised (null when there is none or it cannot be read). */
export async function primaryVoice(actor: Actor): Promise<VoiceSummary | null> {
  const id = actor.references.voiceProfile;
  const voice = id ? await readVoice(id).catch(() => null) : null;
  return voice ? voiceSummary(voice) : null;
}

const byLevel = (caps: Capability[], level: EvidenceLevel) => caps.filter((c) => c.level === level).map((c) => c.label);

/**
 * One compact paragraph per actor for casting and for the writer: what the pictures show, the
 * casting options, and the evidence. No personas, no claims about the person.
 */
export function actorBrief(actor: Actor, caps: Capability[], voice: VoiceSummary | null): string {
  const i = actor.identity;
  const c = actor.casting;
  const look = [i.gender, i.apparentAge && `apparent age ${i.apparentAge}`, i.ethnicity, i.hair, i.build && `${i.build} build`, ...i.distinguishing].filter(Boolean).join(", ");
  const still = byLevel(caps, "still").filter((l) => !/view$/.test(l));
  const lines = [
    `${actor.id}: ${actor.displayName}. Looks: ${look || "not recorded"}.`,
    c.formats.length ? `Formats: ${c.formats.map((f) => FORMAT_LABEL[f]).join(", ")}.` : "",
    c.potentialRoles.length ? `Possible fictional roles: ${c.potentialRoles.join("; ")}.` : "",
    `Evidence: ${byLevel(caps, "demonstrated").join("; ") || "no approved video"}. Approved stills: ${still.join(", ") || "master and angles only"}. Unapproved stills exist for ${byLevel(caps, "provisional").length} uses.`,
    voice ? `Voice: ${voice.name} (${voice.engine} "${voice.speaker}")${voice.wordsPerMinute ? `, measured pace ${Math.round(voice.wordsPerMinute)} wpm on one line` : ""}${voice.approved ? "" : ", not approved"}.` : "Voice: none linked.",
    c.avoid ? `Casting cautions: ${c.avoid}` : "",
    actor.limitations.length ? `Known limitations: ${actor.limitations.map((l) => `${l.ref} ${l.note}`).join("; ")}.` : "",
    actor.doNotPairWith.length ? `Never in the same production as: ${actor.doNotPairWith.map((p) => `${p.actorId} (${p.reason})`).join("; ")}.` : "",
  ];
  return lines.filter(Boolean).join(" ");
}
