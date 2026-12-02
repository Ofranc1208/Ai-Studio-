/** Actor reference gate: the master portrait is the authoritative identity for every downstream stage. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { approvalCheck, decide, effectiveApproval, type GateCheck, type Pins } from "@/lib/quality/approval";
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

/** Owner decision on the master reference; approval pins the portrait hash it was judged on. */
export async function reviewActorReference(
  actor: Actor,
  input: { decision: "approved" | "rejected"; by: string; notes?: string },
  at = new Date().toISOString(),
): Promise<Actor> {
  const pins = await actorReferencePins(actor);
  // A stored "approved" whose portrait has since changed is effectively invalidated and may be re-reviewed.
  const status = effectiveApproval(actor.approval, pins).status;
  if (status !== "pending_review" && status !== "invalidated") {
    throw new StudioError("validation", "Only pending_review or invalidated actors can be approved or rejected.");
  }
  if (input.decision === "approved" && pins[ACTOR_PORTRAIT_PIN] === "missing") {
    throw new StudioError("validation", "Cannot approve: the master portrait file is missing.");
  }
  const approval = decide({ decision: input.decision === "approved" ? "approve" : "reject", by: input.by, notes: input.notes, pins, at });
  return {
    ...actor,
    approval,
    updatedAt: at,
    productionHistory: [...actor.productionHistory, { at, event: input.decision, detail: input.notes }],
  };
}
