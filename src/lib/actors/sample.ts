/** An actor's sample talking clip (shown on hover in the Cast step). Versioned file in the actor folder; never overwrites. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { decide } from "@/lib/quality/approval";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { actorDir, readActor, writeActor } from "./store";
import type { Actor } from "./schema";

const isMp4 = (b: Buffer) => b.length > 12 && b.toString("ascii", 4, 8) === "ftyp";

export async function setActorSample(actorId: string, bytes: Buffer, meta: { text?: string; note?: string } = {}, at = new Date().toISOString()): Promise<Actor> {
  if (!isMp4(bytes)) throw new StudioError("validation", "The sample must be an MP4 video.");
  const actor = await readActor(actorId);
  let n = 1;
  while (true) {
    try {
      await writeBufferExclusive(path.join(actorDir(actorId), `sample_v${n}.mp4`), bytes);
      break;
    } catch {
      if (++n > 99) throw new StudioError("validation", "Too many sample versions.");
    }
  }
  const file = `sample_v${n}.mp4`;
  return writeActor({ ...actor, sample: { file, sha256: sha256(bytes), text: meta.text ?? "", note: meta.note ?? "" }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "sample_set", detail: `${file}${meta.note ? ` (${meta.note})` : ""}` }] });
}

/** Optional short reference video (MP4) of the actor: versioned reference_video_vN.mp4, never overwrites. */
export async function setActorReferenceVideo(actorId: string, bytes: Buffer, meta: { note?: string } = {}, at = new Date().toISOString()): Promise<Actor> {
  if (!isMp4(bytes)) throw new StudioError("validation", "The reference video must be an MP4.");
  if (bytes.length > 200 * 1024 * 1024) throw new StudioError("validation", "Keep the reference video under 200 MB (a short clip is enough).");
  const actor = await readActor(actorId);
  let n = 1;
  while (true) {
    try {
      await writeBufferExclusive(path.join(actorDir(actorId), `reference_video_v${n}.mp4`), bytes);
      break;
    } catch {
      if (++n > 99) throw new StudioError("validation", "Too many reference video versions.");
    }
  }
  const file = `reference_video_v${n}.mp4`;
  return writeActor({ ...actor, referenceVideo: { file, sha256: sha256(bytes), note: meta.note ?? "", at }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "reference_video_set", detail: `${file}${meta.note ? ` (${meta.note})` : ""}` }] });
}

/** Owner or delegate decision on the current sample clip; pins the clip hash so a replaced sample is no longer approved. */
export async function reviewSample(actorId: string, input: { decision: "approve" | "reject"; by: string; notes?: string }, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  if (!actor.sample) throw new StudioError("validation", "This actor has no sample clip yet.");
  const sha = await sha256FileOrMissing(path.join(actorDir(actorId), actor.sample.file));
  if (sha === "missing") throw new StudioError("validation", `${actor.sample.file} is missing.`);
  const review = decide({ ...input, pins: { "actor.sample": sha }, at });
  return writeActor({ ...actor, sample: { ...actor.sample, review }, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: `sample_${input.decision}d`, detail: `${actor.sample.file} by ${input.by}${input.notes ? `: ${input.notes}` : ""}` }] });
}