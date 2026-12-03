/**
 * Find the recorded graph behind an asset and describe it for the "How this was made" panel.
 * Lookup order: the studio's own generation record, the preserved ComfyUI history, a graph file
 * saved next to the asset, then the graph ComfyUI embedded in the PNG. The first that has a graph wins.
 */
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import type { RecipeManifest } from "@/lib/comfy/types";
import { loadRecipe } from "@/lib/recipes/load";
import { resolveUnder } from "@/lib/storage/paths";
import { actorsRoot, comfyInputRoot, libraryRoot, projectsRoot, recipesRoot, scenesRoot, ugcRoot, managedLibraryRoot } from "@/lib/storage/roots";
import { inferRecipe, KIND_LABEL, kindFromGraph, readPngComfyMeta, referencesWithRoles, summarizeGraph, type ApiGraph, type GraphSummary, type Kind, type Reference } from "./graph";
import { PROMPT_ID_RE, provenanceRoot, readHistoryJob, readRecord, type RecordedInput } from "./store";

export const MEDIA_ROOTS = ["actors", "scenes", "locations", "projects", "ugc"] as const;
export type MediaRoot = (typeof MEDIA_ROOTS)[number];

export function mediaRootPath(root: MediaRoot): string {
  switch (root) {
    case "actors": return actorsRoot();
    case "scenes": return scenesRoot();
    case "locations": return path.join(managedLibraryRoot(), "scenes-bg");
    case "projects": return projectsRoot();
    case "ugc": return ugcRoot();
  }
}

export type LookupInput = { /** What the caller knows this asset is (used when nothing recorded it). */ kind?: Kind; /** Display name for the asset (used for the saved workflow name). */ label?: string; promptId?: string | null; root?: MediaRoot; /** media file, relative to the root */ rel?: string; /** saved API graph JSON, relative to the root */ graphRel?: string };

export type RefView = Reference & { available: boolean; sha256: string | null };
export type GenerationView = {
  found: true;
  /** Where the graph came from. */
  source: "recorded" | "comfy-history" | "saved-graph" | "png-metadata" | "video-metadata";
  promptId: string | null;
  /** Stable key for caches and workflow file names. */
  key: string;
  kind: Kind;
  kindLabel: string;
  label: string;
  submittedAt: string | null;
  recipe: { id: string; version: string; fingerprint: string; title: string; inferred: boolean } | null;
  summary: GraphSummary;
  references: RefView[];
  outputs: Array<{ file: string; subfolder: string }>;
  elapsedMs: number | null;
  graph: ApiGraph;
};
export type NotFound = { found: false; reason: string };

let recipeCache: Array<{ manifest: RecipeManifest; workflow: ApiGraph }> | null = null;
function allRecipes(): Array<{ manifest: RecipeManifest; workflow: ApiGraph }> {
  if (recipeCache) return recipeCache;
  const out: Array<{ manifest: RecipeManifest; workflow: ApiGraph }> = [];
  try {
    for (const e of readdirSync(recipesRoot(), { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      try {
        out.push(loadRecipe(e.name));
      } catch {
        // folder without a valid recipe
      }
    }
  } catch {
    // no recipes folder
  }
  return (recipeCache = out);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

function looksLikeGraph(v: unknown): v is ApiGraph {
  return !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v as object).length > 0 && Object.values(v as object).every((n) => n && typeof n === "object" && typeof (n as { class_type?: unknown }).class_type === "string");
}

/** Prompt id written beside a media file by the studio or the plate scripts: <file>.json or <name>.json. */
async function sidecarPromptId(full: string): Promise<string | null> {
  const names = [`${full}.json`, full.replace(/\.[^.\\/]+$/, ".json")];
  for (const n of names) {
    const j = await readJson<{ promptId?: string; comfyui?: { prompt_id?: string } }>(n);
    const id = j?.promptId ?? j?.comfyui?.prompt_id;
    if (id && PROMPT_ID_RE.test(id)) return id;
  }
  return null;
}

type Found = { graph: ApiGraph; source: GenerationView["source"]; promptId: string | null; savedAt: string | null; rec: Awaited<ReturnType<typeof readRecord>>; outputs: Array<{ file: string; subfolder: string }> };

async function byPromptId(promptId: string): Promise<Found | null> {
  const rec = await readRecord(promptId);
  if (rec && looksLikeGraph(rec.graph)) return { graph: rec.graph, source: "recorded", promptId, savedAt: rec.submittedAt, rec, outputs: rec.outputs.map((o) => ({ file: o.file, subfolder: o.subfolder })) };
  const h = await readHistoryJob(promptId);
  if (h) return { graph: h.graph, source: "comfy-history", promptId, savedAt: h.savedAt || null, rec: null, outputs: h.outputs.map((o) => ({ file: o.filename, subfolder: o.subfolder })) };
  return null;
}

export async function locateGeneration(input: LookupInput): Promise<Found | null> {
  const tried = new Set<string>();
  const tryId = async (id: string | null | undefined) => {
    if (!id || tried.has(id)) return null;
    tried.add(id);
    return byPromptId(id);
  };
  const direct = await tryId(input.promptId);
  if (direct) return direct;
  if (!input.root) return null;
  const base = mediaRootPath(input.root);
  if (input.rel) {
    const full = resolveUnder(base, input.rel);
    const viaSidecar = await tryId(await sidecarPromptId(full));
    if (viaSidecar) return viaSidecar;
  }
  if (input.graphRel) {
    const g = await readJson<unknown>(resolveUnder(base, input.graphRel));
    if (looksLikeGraph(g)) return { graph: g, source: "saved-graph", promptId: null, savedAt: null, rec: null, outputs: [] };
  }
  if (input.rel && /\.png$/i.test(input.rel)) {
    const full = resolveUnder(base, input.rel);
    try {
      const meta = readPngComfyMeta(await readFile(full));
      if (looksLikeGraph(meta.prompt)) return { graph: meta.prompt, source: "png-metadata", promptId: null, savedAt: null, rec: null, outputs: [] };
    } catch {
      // unreadable file
    }
  }
  if (input.rel && /\.(mp4|mov|webm)$/i.test(input.rel)) {
    // ComfyUI's video writer stores the API graph in the container's "prompt" tag.
    try {
      const { resolveFfprobe, runProcess } = await import("@/lib/editor/media");
      const r = await runProcess(resolveFfprobe().path, ["-v", "error", "-show_entries", "format_tags=prompt", "-of", "json", resolveUnder(base, input.rel)], 20_000);
      const tag = (JSON.parse(r.stdout) as { format?: { tags?: { prompt?: string } } }).format?.tags?.prompt;
      const g: unknown = tag ? JSON.parse(tag) : null;
      if (looksLikeGraph(g)) return { graph: g, source: "video-metadata", promptId: null, savedAt: null, rec: null, outputs: [] };
    } catch {
      // ffprobe missing or no tag
    }
  }
  return null;
}

/** Resolve an asset to its recorded generation, or say why there is none. */
export async function describeGeneration(input: LookupInput): Promise<GenerationView | NotFound> {
  const f = await locateGeneration(input);
  if (!f) return { found: false, reason: "No recorded graph for this item. It was made before the studio started recording, and ComfyUI no longer has its history." };
  const summary = summarizeGraph(f.graph);
  const prefix = summary.outputs[0]?.prefix ?? "";
  const kind: Kind = f.rec?.kind ?? input.kind ?? kindFromGraph(f.graph, prefix);
  let manifest: (Pick<RecipeManifest, "id" | "version" | "fingerprint" | "title"> & { targets?: RecipeManifest["targets"] }) | null = null;
  let inferred = false;
  if (f.rec?.recipe) {
    manifest = allRecipes().find((r) => r.manifest.id === f.rec!.recipe!.id)?.manifest ?? { ...f.rec.recipe };
  } else {
    const m = inferRecipe(f.graph, allRecipes());
    if (m) {
      manifest = m;
      inferred = true;
    }
  }
  const refs = referencesWithRoles(f.graph, manifest as RecipeManifest | null, kind);
  const recorded = new Map<string, RecordedInput>((f.rec?.inputs ?? []).map((i) => [`${i.nodeId}:${i.input}`, i]));
  const references: RefView[] = [];
  for (const r of refs) {
    const rec = recorded.get(`${r.nodeId}:${r.input}`);
    references.push({ ...r, role: rec?.role ?? r.role, sha256: rec?.sha256 ?? null, available: (await refFile(r.ref, rec?.stored ?? null)) !== null });
  }
  const key = f.promptId ?? `g-${createHash("sha256").update(JSON.stringify(f.graph)).digest("hex").slice(0, 16)}`;
  return {
    found: true,
    source: f.source,
    promptId: f.promptId,
    key,
    kind,
    kindLabel: KIND_LABEL[kind],
    label: f.rec?.label ?? input.label ?? KIND_LABEL[kind],
    submittedAt: f.savedAt,
    recipe: manifest ? { id: manifest.id, version: manifest.version, fingerprint: manifest.fingerprint, title: manifest.title, inferred } : null,
    summary,
    references,
    outputs: f.outputs,
    elapsedMs: f.rec?.elapsedMs ?? null,
    graph: f.graph,
  };
}

/** Where a reference file lives now: the permanent copy, ComfyUI's input folder, or the preserved input folder. */
export async function refFile(ref: string, stored: string | null): Promise<string | null> {
  const candidates: string[] = [];
  try {
    if (stored) candidates.push(resolveUnder(path.join(provenanceRoot(), "inputs"), stored));
    candidates.push(resolveUnder(comfyInputRoot(), ref));
    for (const d of preservedInputDirs()) candidates.push(resolveUnder(d, ref), resolveUnder(d, path.basename(ref)));
  } catch {
    return null;
  }
  for (const c of candidates) {
    try {
      await access(c);
      return c;
    } catch {
      // next
    }
  }
  return null;
}

function preservedInputDirs(): string[] {
  const wf = path.join(libraryRoot(), "03_Workflows");
  const out: string[] = [];
  try {
    for (const e of readdirSync(wf, { withFileTypes: true })) if (e.isDirectory() && e.name.startsWith("media_preservation")) out.push(path.join(wf, e.name, "input"));
  } catch {
    // none
  }
  return out;
}

