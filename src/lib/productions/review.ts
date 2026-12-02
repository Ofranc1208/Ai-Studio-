/** Production lifecycle: create the edit manifest, register a render, owner final review. */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { approvalCheck, assertNotExperimental, changedPins, decide, pendingApproval, type GateCheck } from "@/lib/quality/approval";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { assemblyState, planAssembly } from "./assembly";
import { CreateProductionFields, FINAL_CHECK_IDS, type FinalCheckId, type Production } from "./schema";
import { productionDir, productionExists, readProduction, writeProduction } from "./store";

export const FINAL_VIDEO_PIN = "final.video";

export async function createProduction(raw: unknown, at = new Date().toISOString()): Promise<Production> {
  const input = CreateProductionFields.parse(raw);
  if (await productionExists(input.id)) throw new StudioError("validation", `Production "${input.id}" already exists.`);
  return writeProduction({
    schema: "studio.production.v1",
    ...input,
    render: null,
    checks: {},
    approval: pendingApproval(),
    history: [{ at, event: "created", detail: `${input.segments.length} segments` }],
    createdAt: at,
    updatedAt: at,
  });
}

/**
 * Register an assembled render. Only possible when every segment passes the
 * assembly gate (or the production is an experimental preview). Each render
 * is a new versioned file; approval and checks reset.
 */
export async function registerRender(
  id: string,
  bytes: Buffer,
  encode: Record<string, unknown> = {},
  at = new Date().toISOString(),
): Promise<Production> {
  const p = await readProduction(id);
  const plan = await planAssembly(p);
  const version = (p.render?.version ?? 0) + 1;
  const file = `final_v${version}.mp4`;
  await writeBufferExclusive(path.join(productionDir(id), file), bytes);
  return writeProduction({
    ...p,
    render: { version, file, sha256: sha256(bytes), at, encode, inputPins: plan.pins },
    checks: {},
    approval: pendingApproval(),
    history: [...p.history, { at, event: "render_registered", detail: `${file}${plan.experimental ? " (experimental preview)" : ""}` }],
    updatedAt: at,
  });
}

async function currentFinalPins(p: Production) {
  const state = await assemblyState(p);
  const renderSha = p.render ? await sha256FileOrMissing(path.join(productionDir(p.id), p.render.file)) : "missing";
  return { state, pins: { ...state.pins, [FINAL_VIDEO_PIN]: renderSha } };
}

/** Effective final approval: approved, and no segment or the render changed since. */
export async function finalApprovalCheck(p: Production): Promise<GateCheck> {
  if (p.experimental) return { label: `production ${p.id}`, ok: false, reason: "experimental preview" };
  const { state, pins } = await currentFinalPins(p);
  const bad = state.checks.filter((c) => !c.ok);
  if (bad.length) return { label: `production ${p.id}`, ok: false, reason: `segments no longer approved: ${bad.map((c) => c.label).join(", ")}` };
  return approvalCheck(`production ${p.id}`, p.approval, pins);
}

export type FinalReviewInput = {
  decision: "approve" | "reject";
  by: string;
  notes?: string;
  checks?: Partial<Record<FinalCheckId, "pass" | "fail" | "not_measured">>;
};

export async function reviewProduction(id: string, input: FinalReviewInput, at = new Date().toISOString()): Promise<Production> {
  const p = await readProduction(id);
  const checks = { ...p.checks };
  for (const [k, status] of Object.entries(input.checks ?? {}) as Array<[FinalCheckId, "pass" | "fail" | "not_measured"]>) {
    if (FINAL_CHECK_IDS.includes(k)) checks[k] = { status, method: "owner" };
  }
  const { state, pins } = await currentFinalPins(p);
  if (input.decision === "approve") {
    assertNotExperimental(p.experimental, `production ${p.id}`);
    if (!p.render) throw new StudioError("validation", "Cannot approve: no render has been registered.");
    if (pins[FINAL_VIDEO_PIN] !== p.render.sha256) throw new StudioError("validation", "Cannot approve: the render file changed or is missing since it was registered.");
    const bad = state.checks.filter((c) => !c.ok);
    if (bad.length) throw new StudioError("validation", `Cannot approve: segments not approved: ${bad.map((c) => `${c.label} (${c.reason})`).join("; ")}.`);
    const changed = changedPins(p.render.inputPins, state.pins);
    if (changed.length) throw new StudioError("validation", `Cannot approve: segments changed since the render (${changed.join(", ")}). Re-assemble.`);
    const open = FINAL_CHECK_IDS.filter((k) => checks[k]?.status !== "pass");
    if (open.length) throw new StudioError("validation", `Cannot approve: checks not passed: ${open.join(", ")}.`);
  }
  return writeProduction({
    ...p,
    checks,
    approval: decide({ decision: input.decision, by: input.by, notes: input.notes, pins, at }),
    history: [...p.history, { at, event: input.decision === "approve" ? "approved" : "rejected", detail: input.notes }],
    updatedAt: at,
  });
}
