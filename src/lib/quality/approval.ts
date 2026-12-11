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

/**
 * Who stands behind a decision. "owner": the owner decided in the studio. "delegated": an agent
 * decided under a delegation the owner gave, named in `delegation`. "automated": a check measured
 * something; it never counts as a decision.
 */
export const AUTHORITIES = ["owner", "delegated", "automated"] as const;
export type Authority = (typeof AUTHORITIES)[number];

export const ApprovalRecordSchema = z.object({
  status: ApprovalStatusSchema,
  by: z.string().nullable(),
  at: z.string().nullable(),
  notes: z.string().optional(),
  pins: PinsSchema.optional(),
  authority: z.enum(AUTHORITIES).optional(),
  /** The delegation a "delegated" decision was made under (for example the owner's thread reference). */
  delegation: z.string().optional(),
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

/** The recorded authority of a decision. Records written before authority was stored say "unrecorded". */
export function approvalAuthority(a: { authority?: Authority; by?: string | null }): Authority | "unrecorded" {
  if (a.authority) return a.authority;
  return byAutomation(a.by) ? "automated" : "unrecorded";
}

/** Keys whose current value differs from (or is missing versus) the pinned value. */
export function changedPins(pinned: Pins | undefined, current: Pins): string[] {
  if (!pinned) return Object.keys(current);
  const keys = new Set([...Object.keys(pinned), ...Object.keys(current)]);
  return [...keys].filter((k) => pinned[k] !== current[k]).sort();
}

export type EffectiveApproval = { status: ApprovalStatus; reason?: string };
type Decided = Pick<ApprovalRecord, "status" | "pins"> & { by?: string | null; authority?: Authority };

/**
 * The status that gates act on. An "approved" record only stays approved while
 * its pins match the current inputs. Approvals recorded before pinning existed
 * carry no pins and must be re-approved.
 */
export function effectiveApproval(approval: Decided, current: Pins): EffectiveApproval {
  if ((approval.status === "approved" || approval.status === "rejected") && approvalAuthority(approval) === "automated") return { status: "pending_review", reason: "decided by an automated check, not by a person; review it" };
  if (approval.status !== "approved") return { status: approval.status };
  if (!approval.pins) return { status: "invalidated", reason: "approved before input pinning; re-approve" };
  const changed = changedPins(approval.pins, current);
  return changed.length ? { status: "invalidated", reason: `changed since approval: ${changed.join(", ")}` } : { status: "approved" };
}

export type GateCheck = { label: string; ok: boolean; reason?: string };

export function approvalCheck(label: string, approval: Decided, current: Pins): GateCheck {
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

/** The body every review route accepts. A decision made in the studio is the owner's; an agent acting under a delegation says so. */
export const DecisionBodySchema = z.object({
  decision: z.enum(["approve", "reject"]),
  by: z.string().trim().min(1),
  notes: z.string().max(1000).optional(),
  authority: z.enum(["owner", "delegated"]).optional(),
  delegation: z.string().max(200).optional(),
});
export type DecisionInput = z.infer<typeof DecisionBodySchema>;

/** May this record be decided again? Pending, invalidated, and any decision the owner has not made yet (delegated or automated). */
export function reviewable(approval: Decided, current: Pins): boolean {
  const status = effectiveApproval(approval, current).status;
  return status === "pending_review" || status === "invalidated" || status === "draft" || approvalAuthority(approval) !== "owner";
}

/**
 * A decision on a stage output. Approval pins the inputs it was judged on. The authority is the
 * owner unless the caller says the decision is delegated, and a delegated decision names its
 * delegation. Automated checks cannot decide.
 */
export function decide(input: DecisionInput & { pins: Pins; at: string }): ApprovalRecord {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  if (byAutomation(input.by) || (input.authority as string | undefined) === "automated") throw new StudioError("validation", "Automated checks report; they never approve or reject. A person decides.");
  const authority = input.authority ?? "owner";
  if (authority === "delegated" && !input.delegation?.trim()) throw new StudioError("validation", "A delegated decision must name the delegation it was made under.");
  const who = { by: input.by, at: input.at, notes: input.notes, authority, ...(authority === "delegated" ? { delegation: input.delegation!.trim() } : {}) };
  return input.decision === "approve" ? { status: "approved", ...who, pins: input.pins } : { status: "rejected", ...who };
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
