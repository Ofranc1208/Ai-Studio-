/** Actor reference gate: the master portrait is the authoritative identity for every downstream stage. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { approvalCheck, decide, reviewable, type DecisionInput, type GateCheck, type Pins } from "@/lib/quality/approval";
import type { Actor } from "./schema";
import { actorDir } from "./store";

export const ACTOR_PORTRAIT_PIN = "actor.masterPortrait";

/** Current pin values for an actor's reference (reads the portrait file). */
export async function actorReferencePins(actor: Actor): Promise<Pins> {
  const file = actor.references.masterPortrait;
  return { [ACTOR_PORTRAIT_PIN]: file ? await sha256FileOrMissing(path.join(actorDir(actor.id), file)) : "missing" };
}

export function actorReferenceCheck(actor: Actor, current: Pins): GateCheck {
  if (!actor.references.masterPortrait) return { label: `actor ${actor.id} master portrait`, ok: false, reason: "no master portrait" };
  return approvalCheck(`actor ${actor.id} master portrait`, actor.approval, current);
}

/** A decision on the master reference; approval pins the portrait hash it was judged on. The owner may confirm or overturn a delegated decision. */
export async function reviewActorReference(actor: Actor, input: DecisionInput, at = new Date().toISOString()): Promise<Actor> {
  const pins = await actorReferencePins(actor);
  if (!reviewable(actor.approval, pins)) throw new StudioError("validation", "The owner has already decided this master portrait.");
  if (input.decision === "approve" && pins[ACTOR_PORTRAIT_PIN] === "missing") {
    throw new StudioError("validation", "Cannot approve: the master portrait file is missing.");
  }
  const approval = decide({ ...input, pins, at });
  return {
    ...actor,
    approval,
    updatedAt: at,
    productionHistory: [...actor.productionHistory, { at, event: input.decision === "approve" ? "approved" : "rejected", detail: [approval.authority, input.notes].filter(Boolean).join(": ") }],
  };
}
