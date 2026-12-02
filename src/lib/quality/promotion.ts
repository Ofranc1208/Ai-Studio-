/**
 * Experimental -> production promotion policy, shared by every asset type.
 * Promotion is not a second approval system: it runs the normal approval gate
 * (enforceGate) over extra provenance checks, then the asset's ordinary owner
 * review. If any original information is missing, the asset stays experimental.
 */
import { z } from "zod";
import { getModel } from "@/lib/models/registry";
import { StudioError } from "@/lib/comfy/errors";
import type { GateCheck, Pins } from "./approval";

export const PromotionRecordSchema = z.object({
  at: z.string(),
  by: z.string(),
  notes: z.string().optional(),
  /** Verified source facts (recipe, model, seed, input hashes) copied at promotion time. */
  source: z.record(z.unknown()),
  licenses: z.array(z.object({ modelId: z.string(), license: z.string(), status: z.string() })),
  /** Input pins that were re-verified as approved and unchanged. */
  dependencies: z.record(z.string()),
  technical: z.string(),
});
export type PromotionRecord = z.infer<typeof PromotionRecordSchema>;

/** A required metadata field: present and non-empty. */
export function presentCheck(label: string, value: unknown): GateCheck {
  const ok = value !== undefined && value !== null && value !== "" && !(typeof value === "object" && Object.keys(value as object).length === 0);
  return ok ? { label, ok } : { label, ok, reason: "missing from the original record" };
}

/** Model licensing from the registry; unknown models (no license metadata) are blocked. */
export function modelLicenseCheck(modelId: string | null | undefined): GateCheck {
  const label = `model license ${modelId ?? "(none)"}`;
  if (!modelId) return { label, ok: false, reason: "no model recorded" };
  const model = getModel(modelId);
  if (!model) return { label, ok: false, reason: "model not in registry (no license metadata)" };
  if (model.license.status !== "cleared") return { label, ok: false, reason: `license ${model.license.name} is ${model.license.status}` };
  return { label, ok: true };
}

export function licenseRecords(modelIds: string[]): PromotionRecord["licenses"] {
  return modelIds.map((id) => {
    const m = getModel(id);
    return { modelId: id, license: m?.license.name ?? "unknown", status: m?.license.status ?? "unknown" };
  });
}

/** Every promotion check must pass; there is no experimental bypass. */
export function enforcePromotion(asset: string, checks: GateCheck[]): void {
  const failing = checks.filter((c) => !c.ok).map((c) => (c.reason ? `${c.label} (${c.reason})` : c.label));
  if (failing.length) throw new StudioError("validation", `Promotion of ${asset} refused; it stays experimental: ${failing.join("; ")}.`);
}

export type PromotionInput = { by: string; notes?: string };
export type PromotionPlan = { checks: GateCheck[]; source: Record<string, unknown>; dependencies: Pins; modelIds: string[] };
