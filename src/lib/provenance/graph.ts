/**
 * Pure helpers that read a ComfyUI API-format graph (what POST /prompt takes):
 * the settings, prompts, models and reference files it uses, and which role each
 * reference plays. No I/O here, so it is cheap to test.
 */
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";

export type ApiGraph = ComfyApiWorkflow;
type Link = [string | number, number];
export const isLink = (v: unknown): v is Link => Array.isArray(v) && v.length === 2 && (typeof v[0] === "string" || typeof v[0] === "number") && typeof v[1] === "number";

export type RefKind = "image" | "mask" | "audio" | "video";
export type GraphInput = { nodeId: string; nodeClass: string; title: string; input: string; kind: RefKind; ref: string };

const FILE_NODES: Array<{ cls: RegExp; input: string; kind: RefKind }> = [
  { cls: /^LoadImageMask$/, input: "image", kind: "mask" },
  { cls: /^LoadImage/, input: "image", kind: "image" },
  { cls: /^LoadAudio/, input: "audio", kind: "audio" },
  { cls: /^(LoadVideo|VHS_LoadVideo)/, input: "video", kind: "video" },
];

const titleOf = (id: string, n: ApiGraph[string]): string => String((n._meta as { title?: string } | undefined)?.title ?? n.class_type ?? id);

/** Every reference file (image, mask, audio, video) the graph loads, in node order. */
export function findInputFiles(g: ApiGraph): GraphInput[] {
  const out: GraphInput[] = [];
  for (const [id, n] of Object.entries(g)) {
    for (const spec of FILE_NODES) {
      if (!spec.cls.test(n.class_type)) continue;
      const ref = n.inputs?.[spec.input];
      if (typeof ref === "string" && ref.trim()) out.push({ nodeId: id, nodeClass: n.class_type, title: titleOf(id, n), input: spec.input, kind: spec.kind, ref });
      break;
    }
  }
  return out.sort((a, b) => a.nodeId.localeCompare(b.nodeId, undefined, { numeric: true }));
}

export type Stage = { node: string; sampler: string | null; scheduler: string | null; steps: number | null; cfg: number | null; seed: number | null; denoise: number | null };
/** How the sampler's negative is wired: real text, an empty encoder, zeroed conditioning (text there has no effect), or no negative input. */
export type NegativeState = "text" | "empty" | "zeroed" | "none";
export type GraphSummary = {
  positive: string;
  negative: string;
  negativeState: NegativeState;
  stages: Stage[];
  seed: number | null;
  steps: number | null;
  cfg: number | null;
  sampler: string | null;
  width: number | null;
  height: number | null;
  frames: number | null;
  fps: number | null;
  models: Array<{ role: string; file: string }>;
  outputs: Array<{ node: string; class: string; prefix: string }>;
  nodeCount: number;
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const MODEL_KEYS: Array<[string, string]> = [["unet_name", "diffusion model"], ["ckpt_name", "checkpoint"], ["clip_name", "text encoder"], ["vae_name", "VAE"], ["lora_name", "LoRA"], ["model_name", "model"]];

/** Follow a link to a literal value (e.g. PrimitiveInt) when the input is wired. */
function literal(g: ApiGraph, v: unknown): unknown {
  if (!isLink(v)) return v;
  const n = g[String(v[0])];
  return n?.inputs?.value ?? undefined;
}

function textOf(n: ApiGraph[string] | undefined): string | null {
  if (!n) return null;
  if (!/TextEncode|CLIPText/i.test(n.class_type)) return null;
  return str(n.inputs?.text) ?? str(n.inputs?.prompt);
}

type Upstream = { text: string; found: boolean; zeroed: boolean };
const NOT_FOUND: Upstream = { text: "", found: false, zeroed: false };

/**
 * Walk upstream from a conditioning link until a text-encode node is found. A zero-out node ends
 * the walk: what feeds it (often the positive encoder) is not the negative and must not be shown as one.
 */
function upstreamText(g: ApiGraph, start: unknown, seen = new Set<string>()): Upstream {
  if (!isLink(start)) return NOT_FOUND;
  const id = String(start[0]);
  if (seen.has(id)) return NOT_FOUND;
  seen.add(id);
  const n = g[id];
  if (!n) return NOT_FOUND;
  if (/ConditioningZeroOut/.test(n.class_type)) return { text: "", found: true, zeroed: true };
  const t = textOf(n);
  if (t !== null) return { text: t, found: true, zeroed: false };
  // A node that passes both on (e.g. LTXVConditioning) outputs positive at slot 0 and negative at slot 1: follow the one this link uses.
  const i = n.inputs ?? {};
  const key = isLink(i.positive) && isLink(i.negative) ? (start[1] === 1 ? "negative" : "positive") : (["conditioning", "positive", "negative"].find((k) => isLink(i[k])) ?? "conditioning");
  return upstreamText(g, i[key], seen);
}

export function summarizeGraph(g: ApiGraph): GraphSummary {
  const stages: Stage[] = [];
  let positive = "";
  let neg: Upstream | null = null;
  const takeNegative = (r: Upstream) => { if (r.found && !neg?.text) neg = r; };
  for (const [id, n] of Object.entries(g)) {
    const i = n.inputs ?? {};
    if (/^KSampler(Advanced)?$/.test(n.class_type)) {
      stages.push({ node: id, sampler: str(i.sampler_name), scheduler: str(i.scheduler), steps: num(i.steps), cfg: num(i.cfg), seed: num(i.seed ?? i.noise_seed), denoise: num(i.denoise) });
      positive ||= upstreamText(g, i.positive).text;
      takeNegative(upstreamText(g, i.negative));
    } else if (n.class_type === "SamplerCustomAdvanced") {
      const sampler = isLink(i.sampler) ? g[String(i.sampler[0])] : undefined;
      const sigmas = isLink(i.sigmas) ? g[String(i.sigmas[0])] : undefined;
      const noise = isLink(i.noise) ? g[String(i.noise[0])] : undefined;
      const guider = isLink(i.guider) ? g[String(i.guider[0])] : undefined;
      const sig = str(sigmas?.inputs?.sigmas);
      stages.push({ node: id, sampler: str(sampler?.inputs?.sampler_name), scheduler: sigmas ? sigmas.class_type : null, steps: sig ? sig.split(",").length - 1 : num(sigmas?.inputs?.steps), cfg: num(guider?.inputs?.cfg ?? guider?.inputs?.video_cfg), seed: num(noise?.inputs?.noise_seed), denoise: null });
      positive ||= upstreamText(g, guider?.inputs?.positive).text;
      takeNegative(upstreamText(g, guider?.inputs?.negative));
    }
  }
  if (!positive) positive = Object.values(g).map(textOf).find((t) => t) ?? "";
  const models: GraphSummary["models"] = [];
  const outputs: GraphSummary["outputs"] = [];
  let width: number | null = null, height: number | null = null, frames: number | null = null, fps: number | null = null;
  for (const [id, n] of Object.entries(g)) {
    const i = n.inputs ?? {};
    for (const [k, role] of MODEL_KEYS) {
      const f = str(i[k]);
      if (f && !models.some((m) => m.file === f)) models.push({ role, file: f });
    }
    if (/^Empty.*Latent/.test(n.class_type)) {
      width ??= num(i.width);
      height ??= num(i.height);
      frames ??= num(literal(g, i.length));
    }
    if (n.class_type === "CreateVideo") fps ??= num(i.fps);
    if (/^Save(Image|Video|Animated|Audio)|^VHS_VideoCombine|^SaveWEBM/.test(n.class_type)) outputs.push({ node: id, class: n.class_type, prefix: str(i.filename_prefix) ?? "" });
  }
  const main = stages[stages.length - 1];
  const n = neg as Upstream | null;
  const negativeState: NegativeState = !n ? "none" : n.zeroed ? "zeroed" : n.text.trim() ? "text" : "empty";
  return { positive, negative: n?.text ?? "", negativeState, stages, seed: stages[0]?.seed ?? null, steps: main?.steps ?? null, cfg: main?.cfg ?? null, sampler: main?.sampler ?? null, width, height, frames, fps, models, outputs, nodeCount: Object.keys(g).length };
}

// ------------------------------------------------------------ recipes and roles

export type Kind = "actor-portrait" | "actor-angle" | "actor-pack" | "scene-plate" | "keyframe" | "broll-clip" | "talking-clip" | "other";
export const KIND_LABEL: Record<Kind, string> = {
  "actor-portrait": "Actor master portrait",
  "actor-angle": "Actor reference angle",
  "actor-pack": "Actor supplemental reference",
  "scene-plate": "Scene plate (location angle)",
  keyframe: "Keyframe",
  "broll-clip": "B-roll clip",
  "talking-clip": "Talking clip",
  other: "Generation",
};

/** Best guess of what a graph made, from its output prefix. Used for jobs recorded outside the studio code. */
export function kindFromPrefix(prefix: string): Kind {
  const p = prefix.replace(/\\/g, "/").toLowerCase();
  if (p.includes("scenes-bg") || p.includes("/scenes/")) return "scene-plate";
  if (p.includes("actors/") && p.includes("angle")) return "actor-angle";
  if (p.includes("actors/")) return "actor-portrait";
  if (p.includes("ugc/")) return "talking-clip";
  if (p.includes("broll")) return "broll-clip";
  if (p.includes("projects/")) return "keyframe";
  return "other";
}

/** Refine the prefix guess with what the graph does: a video output is a clip (talking when it loads audio). */
export function kindFromGraph(g: ApiGraph, prefix: string): Kind {
  const byPrefix = kindFromPrefix(prefix);
  if (byPrefix === "talking-clip" || byPrefix === "broll-clip") return byPrefix;
  const makesVideo = Object.values(g).some((n) => /^(SaveVideo|VHS_VideoCombine|SaveWEBM|SaveAnimated)/.test(n.class_type));
  if (makesVideo) return Object.values(g).some((n) => /^LoadAudio/.test(n.class_type)) ? "talking-clip" : "broll-clip";
  return byPrefix;
}

/** Role of a reference, from the recipe's patch target key and what is being made. */
export function roleLabel(recipeId: string | null, key: string | null, kind: Kind, fallback: string): string {
  const r = recipeId ?? "";
  // Image 2 and 3 carry whatever the shot's reference plan chose (scene master, prop, wardrobe, angle...);
  // the plan records that role at submission. Without a record, say what the slot does, not a guess at what it held.
  if (/^qwen-image-edit-2511-multiref/.test(r)) {
    if (key === "image") return "Image 1: sets the canvas and composition (role not recorded)";
    if (key === "image2" || key === "image3") return `Image ${key.slice(-1)}: conditioning reference (what it held was not recorded)`;
  }
  if (/^qwen-image-edit-2511/.test(r) && key === "image") {
    if (kind === "scene-plate") return "Master wide plate (the empty room this angle is built from)";
    if (kind === "actor-angle" || kind === "actor-pack") return "Identity master portrait (the only identity reference)";
    return "Identity master or base image";
  }
  if (/^ltx/.test(r)) {
    if (key === "image") return kind === "broll-clip" ? "Start frame (approved keyframe)" : "Start frame (actor still)";
    if (key === "audio") return "Dialogue audio (approved voice take)";
  }
  if (/facelock/.test(r)) {
    if (key === "image") return "Base scene image";
    if (key === "mask") return "Face mask";
  }
  return fallback;
}

export type RecipeLite = { id: string; version: string; fingerprint: string; title?: string };

/**
 * Which recipe a graph came from, when it was not recorded: every patch target node of the
 * recipe exists in the graph with the same node class. Best match wins; null when none fits.
 */
export function inferRecipe(g: ApiGraph, recipes: Array<{ manifest: RecipeManifest; workflow: ComfyApiWorkflow }>): RecipeManifest | null {
  let best: { m: RecipeManifest; score: number } | null = null;
  for (const { manifest: m, workflow: w } of recipes) {
    const nodes = Object.keys(w);
    const same = nodes.filter((id) => g[id]?.class_type === w[id]!.class_type).length;
    if (same < nodes.length * 0.9 || Object.keys(g).length > nodes.length + 2) continue;
    const targets = Object.values(m.targets);
    if (!targets.every((t) => g[t.node]?.class_type === w[t.node]?.class_type)) continue;
    const score = same * 10 + targets.length - (m.status === "superseded" ? 1 : 0);
    if (!best || score > best.score) best = { m, score };
  }
  return best?.m ?? null;
}

export type Reference = GraphInput & { role: string };

/** Each reference with the role it plays (recipe patch targets name the roles). */
export function referencesWithRoles(g: ApiGraph, manifest: RecipeLite & { targets?: RecipeManifest["targets"] } | null, kind: Kind, roles?: Record<string, string>): Reference[] {
  const targets = manifest?.targets ?? {};
  return findInputFiles(g).map((f) => {
    const key = Object.entries(targets).find(([, t]) => t.node === f.nodeId && t.input === f.input)?.[0] ?? null;
    return { ...f, role: (key && roles?.[key]) || roleLabel(manifest?.id ?? null, key, kind, `${f.kind === "audio" ? "Audio" : f.kind === "mask" ? "Mask" : "Reference image"} (${f.title}, node ${f.nodeId})`) };
  });
}

// ------------------------------------------------------------ PNG metadata

/** The `prompt` (API graph) and `workflow` (UI graph) text chunks ComfyUI embeds in its PNG outputs. */
export function readPngComfyMeta(png: Buffer): { prompt: ApiGraph | null; workflow: unknown | null } {
  const out: { prompt: ApiGraph | null; workflow: unknown | null } = { prompt: null, workflow: null };
  if (png.length < 16 || png.readUInt32BE(0) !== 0x89504e47) return out;
  let o = 8;
  while (o + 12 <= png.length) {
    const len = png.readUInt32BE(o);
    const type = png.toString("latin1", o + 4, o + 8);
    if (type === "IEND") break;
    if (type === "tEXt") {
      const data = png.subarray(o + 8, o + 8 + len);
      const z = data.indexOf(0);
      const key = data.toString("latin1", 0, z);
      if (key === "prompt" || key === "workflow") {
        try {
          const val = JSON.parse(data.toString("utf8", z + 1));
          if (key === "prompt") out.prompt = val as ApiGraph;
          else out.workflow = val;
        } catch {
          // damaged chunk: ignore
        }
      }
    }
    o += 12 + len;
  }
  return out;
}