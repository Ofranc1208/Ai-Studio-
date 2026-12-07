/**
 * Generation Inspector: the lifecycle of one shot, from the contract to what ComfyUI received.
 *
 *   planned   what a run would submit now: the same dry run the Regenerate button's preview uses
 *             (production/plan.ts), built from the current contract. Never written anywhere.
 *   executed  what a past run did: its generation record, written when it ran (production/record.ts).
 *             It is read back as recorded and never rebuilt from current settings. A version made
 *             before records existed says so; its graph is still in "How this was made" (provenance).
 *
 * Comparing the two shows what changed since a version was made (prompt, references, recipe,
 * sampler, contract), which is why a version reads as out of date.
 */
import { readFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { generateShot } from "@/lib/projects/generate";
import type { Shot, Take } from "@/lib/projects/schema";
import { findShot } from "@/lib/projects/shots";
import { projectFile, readProject } from "@/lib/projects/store";
import { contractRevision } from "./contract";
import { loadFacts, planClip } from "./plan";
import { RECORD_SCHEMA, type GenerationRecord } from "./record";

export type PlannedStage = {
  /** The dry-run record (null when the run would be refused, or the recipe has no graph preview). */
  record: GenerationRecord | null;
  /** Why a run would be refused now (missing lock, unapproved start image...), as the run itself says it. */
  blocked: string | null;
  /** Talking clips: the compiled motion and recipe (their graph is planned by the lip-sync engine at run time). */
  clip: { recipeId: string; motion: string; negative: string; negativeUse: string; clipS: number } | null;
};

export type ExecutedVersion = {
  kind: "keyframe" | "clip";
  versionId: string;
  at: string;
  recipeId: string | null;
  seed: number | null;
  promptId: string | null;
  sourceHash: string | null;
  record: GenerationRecord | null;
  /** Why there is no record (older version, unreadable file). */
  missing: string | null;
};

export type ShotInspection = {
  projectId: string;
  shotId: string;
  contract: string;
  planned: { keyframe: PlannedStage; clip: PlannedStage | null };
  versions: ExecutedVersion[];
};

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function readVersionRecord(projectId: string, t: Take): Promise<{ record: GenerationRecord | null; missing: string | null }> {
  if (!t.recordFile) return { record: null, missing: "Made before generation records were written. Its graph, prompt and references as ComfyUI received them are in “How this was made”." };
  try {
    const r = JSON.parse(await readFile(projectFile(projectId, t.recordFile), "utf8")) as GenerationRecord;
    if (r.schema !== RECORD_SCHEMA) return { record: null, missing: `The record ${t.recordFile} has an unknown format (${String(r.schema)}).` };
    return { record: r, missing: null };
  } catch (e) {
    return { record: null, missing: `The record ${t.recordFile} could not be read: ${errText(e)}` };
  }
}

async function plannedKeyframe(projectId: string, shot: Shot): Promise<PlannedStage> {
  if (!shot.recipe) return { record: null, blocked: shot.technique === "graphic" ? "A designed card: built from the brand kit, not generated." : "No image recipe on this shot.", clip: null };
  try {
    const r = (await generateShot(projectId, shot.id, { step: "keyframe", dryRun: true })) as { record?: GenerationRecord };
    return { record: r.record ?? null, blocked: null, clip: null };
  } catch (e) {
    return { record: null, blocked: errText(e), clip: null };
  }
}

async function plannedClip(projectId: string, shot: Shot): Promise<PlannedStage | null> {
  if (shot.technique !== "talking" && shot.technique !== "broll-i2v") return null;
  const p = await readProject(projectId);
  const plan = planClip(p, shot, await loadFacts(p), null, null);
  const clip = { recipeId: plan.recipe.id, motion: plan.compiled.motion, negative: plan.compiled.negative, negativeUse: plan.compiled.negativeUse.motion, clipS: plan.resolved.clipS };
  try {
    const r = (await generateShot(projectId, shot.id, { step: "clip", dryRun: true })) as { record?: GenerationRecord };
    return { record: r.record ?? null, blocked: null, clip };
  } catch (e) {
    return { record: null, blocked: errText(e), clip };
  }
}

/** Everything the Inspector shows for a shot. Read-only: dry runs write nothing. */
export async function inspectShot(projectId: string, shotId: string): Promise<ShotInspection> {
  const p = await readProject(projectId);
  const shot = findShot(p, shotId);
  const versions: ExecutedVersion[] = [];
  for (const [kind, list] of [["keyframe", shot.candidates], ["clip", shot.takes]] as const) {
    for (const t of list) versions.push({ kind, versionId: t.takeId, at: t.at, recipeId: t.recipeId, seed: t.seed, promptId: t.promptId, sourceHash: t.sourceHash, ...(await readVersionRecord(p.id, t)) });
  }
  return { projectId: p.id, shotId: shot.id, contract: contractRevision(p), planned: { keyframe: await plannedKeyframe(p.id, shot), clip: await plannedClip(p.id, shot) }, versions };
}

export type Change = { field: string; then: string; now: string };

const slotsOf = (r: GenerationRecord) => (r.references?.plan.slots ?? []).map((s) => `${s.key}: ${s.source === "repeat" ? `repeat of ${s.id}` : `${s.source} ${s.id} (${s.sha256.slice(0, 10)})`}`).join("\n");
const sampler = (r: GenerationRecord) => `cfg ${r.capabilities.cfg ?? "?"} · ${r.capabilities.steps ?? "?"} steps · ${r.capabilities.sampler ?? "?"}/${r.capabilities.scheduler ?? "?"}`;

/** What differs between a recorded run and the run planned now (empty = it would be submitted the same, seed aside). */
export function compareRecords(then: GenerationRecord, now: GenerationRecord): Change[] {
  if (then.kind !== now.kind) throw new StudioError("validation", `Cannot compare a ${then.kind} record with a ${now.kind} plan.`);
  const fields: Array<[string, (r: GenerationRecord) => string]> = [
    ["Contract revision", (r) => r.contract],
    ["Recipe", (r) => `${r.recipe.id} v${r.recipe.version} (${r.recipe.fingerprint.slice(0, 12)})`],
    ["Sampler", sampler],
    ["Image prompt", (r) => (r.kind === "keyframe" ? r.compiled.image : "")],
    ["Motion prompt", (r) => (r.kind === "clip" ? r.compiled.motion : "")],
    ["Negative", (r) => r.compiled.negative],
    ["Negative use", (r) => String(r.kind === "keyframe" ? r.compiled.negativeUse.image : r.compiled.negativeUse.motion)],
    ["Reference slots", slotsOf],
    ["Clip length", (r) => (r.kind === "clip" ? `${r.resolved.clipS}s` : "")],
    ["Source hash", (r) => r.sourceHash],
  ];
  return fields.map(([field, f]) => ({ field, then: f(then), now: f(now) })).filter((c) => c.then !== c.now);
}
