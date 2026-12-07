/**
 * What a recipe can actually take, read from its manifest and its graph (never assumed):
 * how many reference images it has, what each slot does (sets the start latent and canvas, or
 * only conditions the text encoder), whether the negative prompt reaches the sampler, and
 * whether it can have any effect at the graph's CFG. The reference resolver and the prompt
 * compiler use this, and the Generation Inspector shows it.
 */
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { isLink, summarizeGraph } from "@/lib/provenance/graph";
import { loadRecipe } from "@/lib/recipes/load";

export type SlotRole = "canvas" | "first-frame" | "reference";
export type ImageSlot = {
  /** Patch-target key (image, image2, image3). */
  key: string;
  node: string;
  role: SlotRole;
  /** Plain description for the inspector. */
  effect: string;
};

/**
 * applied: mapped and CFG > 1 (the negative steers the sampler);
 * no-effect: mapped but the graph runs at CFG 1 (the negative is encoded but cannot steer);
 * zeroed: the graph zeroes the negative conditioning (text there has no effect);
 * fixed: the graph has its own negative text and the studio cannot change it;
 * unmapped: the graph has an empty negative encoder the recipe does not expose (it runs empty);
 * none: the sampler has no negative input.
 */
export type NegativeSupport = "applied" | "no-effect" | "zeroed" | "fixed" | "unmapped" | "none";

export type RecipeCapabilities = {
  recipeId: string;
  version: string;
  kind: "image" | "video";
  /** Text-to-image or text+image edit: does it take a person/scene reference at all? */
  imageSlots: ImageSlot[];
  takesAudio: boolean;
  negative: NegativeSupport;
  negativeNote: string;
  cfg: number | null;
  sampler: string | null;
  scheduler: string | null;
  steps: number | null;
  /** The family decides prompt phrasing (compiler.ts). */
  family: "qwen-edit" | "z-image" | "ltx" | "minimax" | "other";
};

function downstream(g: ComfyApiWorkflow, from: string): Set<string> {
  const users = new Map<string, string[]>();
  for (const [id, n] of Object.entries(g)) for (const v of Object.values(n.inputs ?? {})) if (isLink(v)) {
    const src = String(v[0]);
    users.set(src, [...(users.get(src) ?? []), id]);
  }
  const seen = new Set<string>();
  const queue = [from];
  while (queue.length) for (const u of users.get(queue.shift()!) ?? []) if (!seen.has(u)) { seen.add(u); queue.push(u); }
  return seen;
}

function familyOf(id: string): RecipeCapabilities["family"] {
  if (id.startsWith("qwen-image-edit")) return "qwen-edit";
  if (id.startsWith("z-image")) return "z-image";
  if (id.startsWith("ltx")) return "ltx";
  if (id.startsWith("minimax")) return "minimax";
  return "other";
}

const NEGATIVE_NOTE: Record<NegativeSupport, string> = {
  applied: "The negative prompt is wired to the sampler and the graph's CFG is above 1, so it steers the result.",
  "no-effect": "The negative prompt is wired, but the graph runs at CFG 1, where a negative cannot steer the sampler. It is recorded as not influential.",
  zeroed: "The graph zeroes the negative conditioning; negative text would have no effect, so none is sent.",
  fixed: "The graph has its own negative text that the studio does not change.",
  unmapped: "The graph has a negative encoder, but the recipe does not expose it, so it runs empty.",
  none: "The model's sampler has no negative input; things to avoid can only be said in the positive prompt.",
};

/** Capabilities of a recipe's graph (pure). */
export function capabilitiesOf(manifest: Pick<RecipeManifest, "id" | "version" | "targets">, workflow: ComfyApiWorkflow): RecipeCapabilities {
  const sum = summarizeGraph(workflow);
  const main = sum.stages[sum.stages.length - 1];
  const imageSlots: ImageSlot[] = Object.entries(manifest.targets)
    .filter(([key, t]) => /^image\d*$/.test(key) && /^LoadImage/.test(workflow[t.node]?.class_type ?? ""))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([key, t]) => {
      const reach = [...downstream(workflow, t.node)].map((id) => workflow[id]!.class_type);
      const video = reach.some((c) => /ImgToVideo|ImageToVideo/.test(c));
      const canvas = reach.some((c) => /^VAEEncode/.test(c));
      const role: SlotRole = video ? "first-frame" : canvas ? "canvas" : "reference";
      const effect = role === "first-frame" ? "The clip starts from this image." : role === "canvas" ? "Sets the starting latent: the output keeps this image's size and leans on its composition; also read as a visual reference." : "Read as a visual reference by the text encoder only; it does not set the size or the starting composition.";
      return { key, node: t.node, role, effect };
    });
  const mapped = Boolean(manifest.targets.negative);
  const cfg = main?.cfg ?? null;
  const negative: NegativeSupport = mapped ? (cfg !== null && cfg > 1 ? "applied" : "no-effect") : sum.negativeState === "zeroed" ? "zeroed" : sum.negativeState === "text" ? "fixed" : sum.negativeState === "empty" ? "unmapped" : "none";
  const isVideo = sum.outputs.some((o) => /Video|Animated|WEBM/.test(o.class));
  return {
    recipeId: manifest.id,
    version: manifest.version,
    kind: isVideo ? "video" : "image",
    imageSlots,
    takesAudio: Boolean(manifest.targets.audio),
    negative,
    negativeNote: NEGATIVE_NOTE[negative],
    cfg,
    sampler: main?.sampler ?? null,
    scheduler: main?.scheduler ?? null,
    steps: main?.steps ?? null,
    family: familyOf(manifest.id),
  };
}

const cache = new Map<string, RecipeCapabilities>();
/** Capabilities of an installed recipe. */
export function recipeCapabilities(id: string): RecipeCapabilities {
  const hit = cache.get(id);
  if (hit) return hit;
  const r = loadRecipe(id);
  const caps = capabilitiesOf(r.manifest, r.workflow);
  cache.set(id, caps);
  return caps;
}
