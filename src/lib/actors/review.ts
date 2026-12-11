/**
 * One review queue for everything an actor is made of: master portrait, angles, supplemental
 * stills, the talking sample (video) and the linked voices (audio). Each item is what a person
 * still has to decide: pending, invalidated, or decided only by a delegated agent or an automated
 * check. Nothing here approves anything by itself.
 */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { approvalAuthority, decide, effectiveApproval, reviewable, type ApprovalRecord, type DecisionInput } from "@/lib/quality/approval";
import { reviewVoiceProfile, VOICE_PROFILE_PIN, voiceProfilePin } from "@/lib/voices/approval";
import { readVoice, writeVoice } from "@/lib/voices/store";
import { ANGLE_PIN, currentVersion, reviewAngle } from "./angles";
import { reviewActorReference, actorReferencePins } from "./approval";
import { PACK_LABEL, PACK_NAMES, PACK_PIN, type PackName } from "./packs";
import { reviewSample } from "./sample";
import { ANGLES, ANGLE_LABEL, type Actor, type Angle } from "./schema";
import { actorDir, listActors, readActor, writeActor } from "./store";

export type ReviewTarget =
  | { kind: "master" }
  | { kind: "angle"; angle: Angle }
  | { kind: "pack"; pack: PackName; id: string }
  | { kind: "sample" }
  | { kind: "voice"; voiceId: string };

export type ReviewItem = {
  actorId: string;
  actorName: string;
  target: ReviewTarget;
  key: string;
  group: "master" | "angle" | PackName | "sample" | "voice";
  label: string;
  media: { type: "image" | "video" | "audio"; src: string } | null;
  status: string;
  authority: string;
  reason: string;
  /** A recorded limitation on this asset, shown beside it. */
  limitation: string | null;
};

const mediaOf = (actorId: string, file: string) => `/api/actors/${actorId}/media/${file}`;

function why(approval: Pick<ApprovalRecord, "status" | "by" | "authority" | "delegation">, status: string, reason?: string): string {
  const auth = approvalAuthority(approval);
  if (status === "invalidated") return reason ?? "changed since it was approved";
  if (approval.status === "approved" && auth === "delegated") return `approved by ${approval.by} under ${approval.delegation ?? "an unnamed delegation"}; not yet confirmed by you`;
  if (approval.status === "rejected" && auth === "delegated") return `rejected by ${approval.by}; not yet confirmed by you`;
  if (auth === "automated") return `${approval.by} checked it automatically; a check is not approval`;
  if (auth === "unrecorded" && approval.status !== "pending_review") return "decided before reviewers were recorded";
  return "waiting for review";
}

async function push(out: ReviewItem[], actor: Actor, target: ReviewTarget, label: string, approval: ApprovalRecord, pins: Record<string, string>, media: ReviewItem["media"], ref: string) {
  if (!reviewable(approval, pins)) return;
  const eff = effectiveApproval(approval, pins);
  const lim = actor.limitations.find((l) => l.ref === ref);
  const group = target.kind === "pack" ? target.pack : target.kind;
  out.push({ actorId: actor.id, actorName: actor.displayName, target, key: `${actor.id}:${ref}`, group, label, media, status: eff.status, authority: approvalAuthority(approval), reason: why(approval, eff.status, eff.reason), limitation: lim ? lim.note : null });
}

/** Everything one actor still needs a person's decision on. */
export async function actorReviewItems(actor: Actor): Promise<ReviewItem[]> {
  const out: ReviewItem[] = [];
  const dir = actorDir(actor.id);
  const master = actor.references.masterPortrait;
  if (master) await push(out, actor, { kind: "master" }, "Master portrait", actor.approval, await actorReferencePins(actor), { type: "image", src: mediaOf(actor.id, master) }, "master");
  for (const angle of ANGLES) {
    const rec = actor.angles[angle];
    const cur = currentVersion(rec);
    if (!rec || !cur) continue;
    await push(out, actor, { kind: "angle", angle }, `${ANGLE_LABEL[angle]} view`, rec.approval, { [ANGLE_PIN]: await sha256FileOrMissing(path.join(dir, cur.file)) }, { type: "image", src: mediaOf(actor.id, cur.file) }, `angle:${angle}`);
  }
  const masterSha = master ? await sha256FileOrMissing(path.join(dir, master)) : "missing";
  for (const pack of PACK_NAMES) {
    for (const [id, rec] of Object.entries(actor.packs[pack])) {
      const cur = currentVersion(rec);
      // a still made from an older master is not reviewable: it has to be made again from the current one
      if (!cur || cur.masterSha256 !== masterSha) continue;
      await push(out, actor, { kind: "pack", pack, id }, PACK_LABEL[id] ?? id, rec.approval, { [PACK_PIN]: await sha256FileOrMissing(path.join(dir, cur.file)) }, { type: "image", src: mediaOf(actor.id, cur.file) }, `${pack}:${id}`);
    }
  }
  if (actor.sample) {
    const review = actor.sample.review ?? { status: "pending_review" as const, by: null, at: null };
    await push(out, actor, { kind: "sample" }, "Talking sample", review, { "actor.sample": await sha256FileOrMissing(path.join(dir, actor.sample.file)) }, { type: "video", src: mediaOf(actor.id, actor.sample.file) }, "sample");
  }
  for (const [slot, voiceId] of [["voice:primary", actor.references.voiceProfile], ["voice:local", actor.references.localVoiceProfile]] as const) {
    if (!voiceId) continue;
    const voice = await readVoice(voiceId).catch(() => null);
    if (!voice) continue;
    const sample = voice.samples.find((s) => s.approval?.status === "approved") ?? voice.samples[0];
    await push(out, actor, { kind: "voice", voiceId }, `${slot === "voice:primary" ? "Primary" : "Local"} voice: ${voice.displayName}`, voice.approval, { [VOICE_PROFILE_PIN]: voiceProfilePin(voice) }, sample ? { type: "audio", src: `/api/voices/${voiceId}/media/${sample.file}` } : null, slot);
  }
  return out;
}

/** The whole library's queue, actor by actor. */
export async function reviewQueue(): Promise<ReviewItem[]> {
  const out: ReviewItem[] = [];
  for (const actor of (await listActors()).sort((a, b) => a.displayName.localeCompare(b.displayName))) out.push(...(await actorReviewItems(actor)));
  return out;
}

/** Approve or reject one supplemental still. Pins the file hash. */
export async function reviewPackTile(actorId: string, pack: PackName, id: string, input: DecisionInput, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  const rec = actor.packs[pack][id];
  const cur = currentVersion(rec);
  if (!rec || !cur) throw new StudioError("validation", `${pack}:${id} has no image yet.`);
  const sha = await sha256FileOrMissing(path.join(actorDir(actorId), cur.file));
  if (sha === "missing") throw new StudioError("validation", `${cur.file} is missing.`);
  const master = actor.references.masterPortrait;
  const masterSha = master ? await sha256FileOrMissing(path.join(actorDir(actorId), master)) : "missing";
  if (input.decision === "approve" && cur.masterSha256 !== masterSha) throw new StudioError("validation", `Cannot approve ${pack}:${id}: it was made from an earlier master portrait.`);
  if (!reviewable(rec.approval, { [PACK_PIN]: sha })) throw new StudioError("validation", `The owner has already decided ${pack}:${id}.`);
  const approval = decide({ ...input, pins: { [PACK_PIN]: sha }, at });
  return writeActor({
    ...actor,
    packs: { ...actor.packs, [pack]: { ...actor.packs[pack], [id]: { ...rec, approval } } },
    updatedAt: at,
    productionHistory: [...actor.productionHistory, { at, event: `pack_${input.decision}d`, detail: `${pack}:${id} v${cur.version} by ${input.by} (${approval.authority})${input.notes ? `: ${input.notes}` : ""}` }],
  });
}

/** One decision on any queue item, through the function that owns that record. */
export async function decideReviewItem(actorId: string, target: ReviewTarget, input: DecisionInput): Promise<void> {
  if (target.kind === "master") await writeActor(await reviewActorReference(await readActor(actorId), input));
  else if (target.kind === "angle") await reviewAngle(actorId, target.angle, input);
  else if (target.kind === "pack") await reviewPackTile(actorId, target.pack, target.id, input);
  else if (target.kind === "sample") await reviewSample(actorId, input);
  else {
    const actor = await readActor(actorId);
    if (actor.references.voiceProfile !== target.voiceId && actor.references.localVoiceProfile !== target.voiceId) throw new StudioError("validation", `Voice ${target.voiceId} is not linked to ${actorId}.`);
    await writeVoice(reviewVoiceProfile(await readVoice(target.voiceId), input));
  }
}
