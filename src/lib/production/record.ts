/**
 * Generation records: what one run actually did, written when it runs (never reconstructed later
 * from current settings). The Generation Inspector reads these. A record holds the contract
 * revision, the story context, the resolved shot, the planned / available / assigned references
 * with their reasons, the compiled prompts with their sections and notes, the recipe and its
 * capabilities, every patch value with its node and input, the sampler settings and the exact
 * graph submitted to ComfyUI, the run's id and duration, and the source hash.
 */
import path from "node:path";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { summarizeGraph } from "@/lib/provenance/graph";
import type { Shot } from "@/lib/projects/schema";
import { projectFile } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import type { RecipeCapabilities } from "./capabilities";
import type { Compiled } from "./compiler";
import type { PlannedReference } from "./contract";
import type { ReferencePlan } from "./references";
import type { ResolvedShot } from "./resolve";

export const RECORD_SCHEMA = "studio.generation-record.v1";

export type Mapping = Array<{ key: string; node: string; nodeClass: string; input: string; value: unknown }>;

export type GenerationRecord = {
  schema: typeof RECORD_SCHEMA;
  kind: "keyframe" | "clip";
  status: "executed" | "dry-run";
  projectId: string;
  shotId: string;
  /** Candidate or take id (null for a dry run). */
  versionId: string | null;
  at: string;
  contract: string;
  resolved: ResolvedShot;
  original: { imagePrompt: string; motionPrompt: string; negativePrompt: string };
  route: { recipeId: string; why: string } | null;
  references: { planned: PlannedReference[] | null; plan: Omit<ReferencePlan, "available"> & { available: Array<Omit<ReferencePlan["available"][number], "path">> } } | null;
  compiled: Compiled;
  recipe: { id: string; version: string; fingerprint: string; modelIds: string[] };
  capabilities: RecipeCapabilities;
  mapping: Mapping;
  settings: ReturnType<typeof summarizeGraph>;
  seed: number;
  graph: ComfyApiWorkflow;
  run: { promptId: string; elapsedMs: number | null; output: unknown } | null;
  sourceHash: string;
  /** Accepted visual proposal revision, when this run was asked to keep one. */
  visualRevision?: string;
  /** Other timeline slots that share this image. The run itself is still one shot. */
  sharedShotIds?: string[];
};

/** Every patch value with the node and input it lands in. */
export function mappingOf(manifest: Pick<RecipeManifest, "targets">, graph: ComfyApiWorkflow): Mapping {
  return Object.entries(manifest.targets).map(([key, t]) => ({ key, node: t.node, nodeClass: graph[t.node]?.class_type ?? "?", input: t.input, value: graph[t.node]?.inputs?.[t.input] ?? null }));
}

export function buildRecord(x: {
  kind: GenerationRecord["kind"];
  projectId: string;
  shot: Shot;
  versionId: string | null;
  contract: string;
  resolved: ResolvedShot;
  route: GenerationRecord["route"];
  references: ReferencePlan | null;
  compiled: Compiled;
  manifest: RecipeManifest;
  capabilities: RecipeCapabilities;
  graph: ComfyApiWorkflow;
  seed: number;
  run: GenerationRecord["run"];
  sourceHash: string;
  at?: string;
  visualRevision?: string;
  sharedShotIds?: string[];
}): GenerationRecord {
  return {
    schema: RECORD_SCHEMA,
    kind: x.kind,
    status: x.run ? "executed" : "dry-run",
    projectId: x.projectId,
    shotId: x.shot.id,
    versionId: x.versionId,
    at: x.at ?? new Date().toISOString(),
    contract: x.contract,
    resolved: x.resolved,
    original: { imagePrompt: x.shot.imagePrompt, motionPrompt: x.shot.motionPrompt, negativePrompt: x.shot.negativePrompt },
    route: x.route,
    references: x.references ? { planned: x.shot.references, plan: { ...x.references, available: x.references.available.map(({ path: _p, ...rest }) => rest) } } : null,
    compiled: x.compiled,
    recipe: { id: x.manifest.id, version: x.manifest.version, fingerprint: x.manifest.fingerprint, modelIds: x.manifest.modelIds },
    capabilities: x.capabilities,
    mapping: mappingOf(x.manifest, x.graph),
    settings: summarizeGraph(x.graph),
    seed: x.seed,
    graph: x.graph,
    run: x.run,
    sourceHash: x.sourceHash,
    ...(x.visualRevision ? { visualRevision: x.visualRevision } : {}),
    ...(x.sharedShotIds?.length ? { sharedShotIds: x.sharedShotIds } : {}),
  };
}

/** Project-relative file of a version's record. */
export const recordFileOf = (shotId: string, versionId: string) => path.posix.join("records", shotId, `${versionId}.json`);

export async function writeRecord(r: GenerationRecord): Promise<string> {
  const rel = recordFileOf(r.shotId, r.versionId ?? `dry-run-${Date.now().toString(36)}`);
  await writeJsonAtomic(projectFile(r.projectId, rel), r);
  return rel;
}
