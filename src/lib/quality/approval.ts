/**
 * Production approval gates shared by every stage (actor reference, scene
 * image, dialogue audio, animated clip, final production).
 *
 * One record shape, one rule set:
 *  - An approval pins the content hashes (or versions) of everything it was
 *    judged on. If any pinned input changes, the approval is no longer
 *    effective ("invalidated"); this is evaluated at every gate, so an
 *    out-of-band file change cannot slip through.
 *  - Production services call enforceGate() with one check per input and
 *    refuse unapproved inputs. Experimental runs may proceed, but their
 *    outputs are stamped experimental and can never be approved.
 * Pure module: no I/O.
 */
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";

export const ApprovalStatusSchema = z.enum(["draft", "pending_review", "approved", "rejected", "invalidated"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

/** input key -> sha256 (or version string) at the moment of approval. */
export const PinsSchema = z.record(z.string());
export type Pins = z.infer<typeof PinsSchema>;

export const ApprovalRecordSchema = z.object({
  status: ApprovalStatusSchema,
  by: z.string().nullable(),
  at: z.string().nullable(),
  notes: z.string().optional(),
  pins: PinsSchema.optional(),
});
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>;

export const pendingApproval = (): ApprovalRecord => ({ status: "pending_review", by: null, at: null });

/**
 * The reviewer name automated checks used to write into approvals. Checks report; only a person
 * approves or rejects. decide() refuses this name, and an existing decision by it counts as
 * awaiting the owner's review (the records on disk are left as they are).
 */
export const AUTOMATED_REVIEWER = "Studio auto-check";
const byAutomation = (by: string | null | undefined) => by?.trim().toLowerCase() === AUTOMATED_REVIEWER.toLowerCase();

/** Keys whose current value differs from (or is missing versus) the pinned value. */
export function changedPins(pinned: Pins | undefined, current: Pins): string[] {
  if (!pinned) return Object.keys(current);
  const keys = new Set([...Object.keys(pinned), ...Object.keys(current)]);
  return [...keys].filter((k) => pinned[k] !== current[k]).sort();
}

export type EffectiveApproval = { status: ApprovalStatus; reason?: string };

/**
 * The status that gates act on. An "approved" record only stays approved while
 * its pins match the current inputs. Approvals recorded before pinning existed
 * carry no pins and must be re-approved.
 */
export function effectiveApproval(approval: Pick<ApprovalRecord, "status" | "pins"> & { by?: string | null }, current: Pins): EffectiveApproval {
  if ((approval.status === "approved" || approval.status === "rejected") && byAutomation(approval.by)) return { status: "pending_review", reason: "decided by an automated check, not by a person; review it" };
  if (approval.status !== "approved") return { status: approval.status };
  if (!approval.pins) return { status: "invalidated", reason: "approved before input pinning; re-approve" };
  const changed = changedPins(approval.pins, current);
  return changed.length ? { status: "invalidated", reason: `changed since approval: ${changed.join(", ")}` } : { status: "approved" };
}

export type GateCheck = { label: string; ok: boolean; reason?: string };

export function approvalCheck(label: string, approval: Pick<ApprovalRecord, "status" | "pins"> & { by?: string | null }, current: Pins): GateCheck {
  const eff = effectiveApproval(approval, current);
  return eff.status === "approved" ? { label, ok: true } : { label, ok: false, reason: eff.reason ?? eff.status };
}

export type GateResult = { experimental: boolean; unapproved: string[] };

/**
 * Production stages refuse any failing check. With experimental=true the stage
 * may run, and the caller must stamp its output experimental.
 */
export function enforceGate(stage: string, checks: GateCheck[], opts: { experimental?: boolean } = {}): GateResult {
  const failing = checks.filter((c) => !c.ok);
  const unapproved = failing.map((c) => (c.reason ? `${c.label} (${c.reason})` : c.label));
  if (failing.length && !opts.experimental) {
    throw new StudioError(
      "validation",
      `${stage} refused: unapproved inputs: ${unapproved.join("; ")}. Approve them first, or run as an experiment (experimental outputs can never be approved for production).`,
    );
  }
  return { experimental: Boolean(opts.experimental), unapproved };
}

/** Owner decision on a stage output. Approval pins the inputs it was judged on. */
export function decide(input: { decision: "approve" | "reject"; by: string; notes?: string; pins: Pins; at: string }): ApprovalRecord {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  if (byAutomation(input.by)) throw new StudioError("validation", "Automated checks report; they never approve or reject. A person decides.");
  return input.decision === "approve"
    ? { status: "approved", by: input.by, at: input.at, notes: input.notes, pins: input.pins }
    : { status: "rejected", by: input.by, at: input.at, notes: input.notes };
}

export type OwnerCheckValue = "pass" | "fail" | "not_measured";
type CheckRecord = { status: "pending" | "pass" | "fail" | "not_measured"; method: "automated" | "owner"; evidence?: string };

/**
 * Merge owner check values into a check map. Only ids in `allowed` are taken;
 * measured (automated) checks can never be overwritten by an owner.
 */
export function applyOwnerChecks<K extends string>(
  current: Partial<Record<K, CheckRecord>>,
  input: Partial<Record<K, OwnerCheckValue>> | undefined,
  allowed: readonly K[],
  automated: readonly K[] = [],
): Partial<Record<K, CheckRecord>> {
  const next = { ...current };
  for (const [id, status] of Object.entries(input ?? {}) as Array<[K, OwnerCheckValue]>) {
    if (allowed.includes(id) && !automated.includes(id)) next[id] = { status, method: "owner" };
  }
  return next;
}

/** Required checks that are not yet "pass". */
export function openChecks<K extends string>(checks: Partial<Record<K, { status: string }>>, required: readonly K[]): K[] {
  return required.filter((id) => checks[id]?.status !== "pass");
}

export function assertNotExperimental(experimental: boolean, what: string): void {
  if (experimental) throw new StudioError("validation", `Cannot approve ${what}: it was produced experimentally from unapproved inputs. Regenerate it from approved inputs.`);
}
