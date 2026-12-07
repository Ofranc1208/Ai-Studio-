/**
 * Generation records: the exact API-format graph the studio sent to ComfyUI, with the
 * reference files it used, written when the job is submitted (so nothing depends on
 * ComfyUI's in-memory history surviving a restart). One file per ComfyUI prompt id:
 *   <library>/_library/provenance/jobs/<promptId>.json
 *   <library>/_library/provenance/inputs/<sha256>.<ext>   copies of the reference files
 *   <library>/_library/provenance/ui/<key>.json           cached UI-format graph for "Open in ComfyUI"
 * Older jobs have no record; they are read from the preserved ComfyUI history exports
 * (see ../history/preserve.ts) or from the graph ComfyUI embeds in its PNG outputs.
 */
import { copyFile, mkdir, readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { RecipeManifest } from "@/lib/comfy/types";
import { sha256File } from "@/lib/media/hash";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { resolveUnder } from "@/lib/storage/paths";
import { comfyInputRoot, historyPreservationRoot, libraryRoot, managedLibraryRoot } from "@/lib/storage/roots";
import { referencesWithRoles, type ApiGraph, type Kind, type RefKind } from "./graph";

export const PROMPT_ID_RE = /^[0-9a-fA-F-]{8,64}$/;

export function provenanceRoot(): string {
  return process.env.STUDIO_PROVENANCE_ROOT?.trim() || path.join(managedLibraryRoot(), "provenance");
}
const jobFile = (promptId: string) => resolveUnder(path.join(provenanceRoot(), "jobs"), `${promptId}.json`);
export const uiCacheFile = (key: string) => resolveUnder(path.join(provenanceRoot(), "ui"), `${key.replace(/[^A-Za-z0-9_-]/g, "_")}.json`);

export type RecordedInput = { nodeId: string; input: string; kind: RefKind; ref: string; role: string; sha256: string | null; stored: string | null };
export type RecordedOutput = { nodeId: string; file: string; subfolder: string; type: string; sha256?: string };
export type GenerationRecord = {
  schema: "studio.generation.v1";
  promptId: string;
  submittedAt: string;
  kind: Kind;
  label: string;
  subject: { type: string; id: string; detail?: string } | null;
  recipe: { id: string; version: string; fingerprint: string; title: string } | null;
  clientTag: string | null;
  graph: ApiGraph;
  inputs: RecordedInput[];
  outputs: RecordedOutput[];
  elapsedMs: number | null;
};

export type RecordMeta = {
  kind: Kind;
  label: string;
  subject?: { type: string; id: string; detail?: string };
  manifest?: RecipeManifest | null;
  clientTag?: string;
  /** The role each patch target played, from the plan that built the graph (patch key -> label). Recorded as is. */
  roles?: Record<string, string>;
};

/** Copy a reference file out of ComfyUI's temporary input folder into the permanent store (deduplicated by hash). */
async function keepInput(ref: string): Promise<{ sha256: string; stored: string } | null> {
  try {
    const from = resolveUnder(comfyInputRoot(), ref);
    const sha = await sha256File(from);
    const stored = `${sha}${path.extname(ref).toLowerCase()}`;
    const dest = path.join(provenanceRoot(), "inputs", stored);
    await mkdir(path.dirname(dest), { recursive: true });
    try {
      await stat(dest);
    } catch {
      await copyFile(from, dest);
    }
    return { sha256: sha, stored };
  } catch {
    return null;
  }
}

/** Write the record the moment ComfyUI accepts the job. Never throws: recording must not break a generation. */
export async function recordSubmission(promptId: string, graph: ApiGraph, meta: RecordMeta): Promise<void> {
  try {
    if (!PROMPT_ID_RE.test(promptId)) return;
    const refs = referencesWithRoles(graph, meta.manifest ?? null, meta.kind, meta.roles);
    const inputs: RecordedInput[] = [];
    for (const r of refs) {
      const kept = await keepInput(r.ref);
      inputs.push({ nodeId: r.nodeId, input: r.input, kind: r.kind, ref: r.ref, role: r.role, sha256: kept?.sha256 ?? null, stored: kept?.stored ?? null });
    }
    const m = meta.manifest;
    const rec: GenerationRecord = {
      schema: "studio.generation.v1",
      promptId,
      submittedAt: new Date().toISOString(),
      kind: meta.kind,
      label: meta.label,
      subject: meta.subject ?? null,
      recipe: m ? { id: m.id, version: m.version, fingerprint: m.fingerprint, title: m.title } : null,
      clientTag: meta.clientTag ?? null,
      graph,
      inputs,
      outputs: [],
      elapsedMs: null,
    };
    await writeJsonAtomic(jobFile(promptId), rec);
  } catch (e) {
    console.warn(`[provenance] could not record ${promptId}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function recordCompletion(promptId: string, output: { nodeId: string; file: string; subfolder?: string; type?: string; sha256?: string }, elapsedMs: number): Promise<void> {
  try {
    const rec = await readRecord(promptId);
    if (!rec) return;
    rec.outputs = [{ nodeId: output.nodeId, file: output.file, subfolder: output.subfolder ?? "", type: output.type ?? "output", sha256: output.sha256 }];
    rec.elapsedMs = elapsedMs;
    await writeJsonAtomic(jobFile(promptId), rec);
  } catch (e) {
    console.warn(`[provenance] could not complete ${promptId}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function readRecord(promptId: string): Promise<GenerationRecord | null> {
  if (!PROMPT_ID_RE.test(promptId)) return null;
  try {
    return JSON.parse(await readFile(jobFile(promptId), "utf8")) as GenerationRecord;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------ preserved ComfyUI history

export type HistoryJob = { promptId: string; savedAt: string; graph: ApiGraph; outputs: Array<{ node: string; filename: string; subfolder: string; type: string }>; clientId: string | null };

async function historyDirs(): Promise<string[]> {
  const dirs = [path.join(historyPreservationRoot(), "jobs")];
  try {
    const wf = path.join(libraryRoot(), "03_Workflows");
    for (const e of await readdir(wf, { withFileTypes: true })) if (e.isDirectory() && e.name.startsWith("history_")) dirs.push(path.join(wf, e.name, "jobs"));
  } catch {
    // no exports folder
  }
  return [...new Set(dirs)];
}

function toHistoryJob(promptId: string, raw: unknown, savedAt: string): HistoryJob | null {
  const rec = raw as { prompt?: unknown; outputs?: Record<string, Record<string, unknown>> } | null;
  const p = rec?.prompt;
  const graph = Array.isArray(p) ? (p[2] as ApiGraph | undefined) : (p as ApiGraph | undefined);
  if (!graph || typeof graph !== "object" || Array.isArray(graph)) return null;
  const extra = Array.isArray(p) ? (p[3] as { client_id?: string } | undefined) : undefined;
  const outputs: HistoryJob["outputs"] = [];
  for (const [node, o] of Object.entries(rec?.outputs ?? {})) {
    for (const kind of ["images", "videos", "gifs", "audio"]) {
      const files = (o as Record<string, unknown>)[kind];
      if (Array.isArray(files)) for (const f of files as Array<{ filename?: string; subfolder?: string; type?: string }>) if (f?.filename) outputs.push({ node, filename: f.filename, subfolder: (f.subfolder ?? "").replace(/\\/g, "/"), type: f.type ?? "output" });
    }
  }
  return { promptId, savedAt, graph, outputs, clientId: extra?.client_id ?? null };
}

/** A job from the preserved ComfyUI history files (live folder first, then dated exports). */
export async function readHistoryJob(promptId: string): Promise<HistoryJob | null> {
  if (!PROMPT_ID_RE.test(promptId)) return null;
  for (const dir of await historyDirs()) {
    try {
      const file = JSON.parse(await readFile(resolveUnder(dir, `${promptId}.json`), "utf8")) as { savedAt?: string; raw?: unknown };
      const job = toHistoryJob(promptId, file.raw, file.savedAt ?? "");
      if (job) return job;
    } catch {
      // not in this folder
    }
  }
  return null;
}

let outputIndex: { stamp: string; byName: Map<string, string[]> } | null = null;

/** Prompt ids whose output file was `filename` (ComfyUI names are unique per job). Built lazily from the preserved history. */
export async function promptIdsForOutput(filename: string): Promise<string[]> {
  const dirs = await historyDirs();
  const parts: string[] = [];
  for (const d of dirs) {
    try {
      parts.push(`${d}:${(await stat(d)).mtimeMs}`);
    } catch {
      // missing
    }
  }
  const stamp = parts.join("|");
  if (!outputIndex || outputIndex.stamp !== stamp) {
    const byName = new Map<string, string[]>();
    for (const d of dirs) {
      let names: string[] = [];
      try {
        names = await readdir(d);
      } catch {
        continue;
      }
      for (const n of names) {
        if (!n.endsWith(".json")) continue;
        try {
          const f = JSON.parse(await readFile(path.join(d, n), "utf8")) as { promptId?: string; summary?: { outputRefs?: Array<{ filename?: string }> } };
          for (const o of f.summary?.outputRefs ?? []) if (o.filename && f.promptId) byName.set(o.filename, [...(byName.get(o.filename) ?? []), f.promptId]);
        } catch {
          // skip unreadable
        }
      }
    }
    outputIndex = { stamp, byName };
  }
  return outputIndex.byName.get(filename) ?? [];
}

