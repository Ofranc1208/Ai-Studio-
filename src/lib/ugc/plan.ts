/**
 * Talking-clip planning: everything before the GPU. Resolves the recipe,
 * benchmark, inputs and approval gate, and builds the patched graph. Used by
 * the generator and by the dry-run endpoint (no uploads, no ComfyUI calls).
 */
import { StudioError } from "@/lib/comfy/errors";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { getLipSyncEngine, type LipSyncEngine, type LipSyncPlan } from "@/lib/lipsync/engine";
import type { GateResult, Pins } from "@/lib/quality/approval";
import { assertBenchmarkCurrent, loadBenchmark, type Benchmark } from "@/lib/recipes/benchmark";
import { loadRecipe } from "@/lib/recipes/load";
import { assertLicensed, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { assertSafeId } from "@/lib/storage/paths";
import { gateTalkingInputs } from "./gate";
import { resolveTalkingInputs, type TalkingInputs } from "./inputs";
import { defaultTalkingPrompt, withMovement, type CreateUgcClip } from "./schema";
import { ugcClipExists } from "./store";

export type PreparedClip = {
  id: string;
  engine: LipSyncEngine;
  manifest: RecipeManifest;
  workflow: ComfyApiWorkflow;
  benchmark: Benchmark | null;
  src: TalkingInputs;
  gate: GateResult & { pins: Pins };
  seed: number;
  prompt: string;
  negative: string;
  aspect: "9:16" | "16:9";
  displayName: string;
  filenamePrefix: string;
};

function clipStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `clip-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function resolveBenchmark(id: string | undefined, engine: LipSyncEngine, manifest: RecipeManifest): Benchmark | null {
  if (!id) return null;
  const b = loadBenchmark(manifest.id, id);
  if (b.engineId !== engine.id) throw new StudioError("validation", `Benchmark ${b.id} is for engine ${b.engineId}, not ${engine.id}.`);
  assertBenchmarkCurrent(b, manifest);
  return b;
}

/** Recipe, benchmark, inputs and approval gate. Throws on unapproved inputs unless input.experimental. */
export async function prepareTalkingClip(input: CreateUgcClip): Promise<PreparedClip> {
  const engine = getLipSyncEngine(input.engineId);
  assertLicensed(engine.modelId);
  const { manifest, workflow } = loadRecipe(engine.recipeId);
  assertRecipeActive(manifest);
  const benchmark = resolveBenchmark(input.benchmarkId, engine, manifest);

  const id = assertSafeId(input.id?.trim() || clipStamp());
  if (await ugcClipExists(id)) throw new StudioError("validation", `Clip "${id}" already exists; clips are never overwritten.`);

  const src = await resolveTalkingInputs(input);
  const gate = await gateTalkingInputs(src, input.experimental);
  return {
    id,
    engine,
    manifest,
    workflow,
    benchmark,
    src,
    gate,
    seed: input.seed ?? benchmark?.defaults.seed ?? Math.floor(Math.random() * 2 ** 48),
    prompt: withMovement(input.prompt?.trim() || defaultTalkingPrompt(src.actor.presentation.subject, src.actor.presentation.pronoun), input.movement),
    negative: input.negative?.trim() ?? benchmark?.defaults.negative ?? "",
    aspect: input.aspect ?? "9:16",
    displayName: input.displayName?.trim() || `Talking clip (${src.actor.displayName})`,
    filenamePrefix: `studio/ugc/${id}/talk`,
  };
}

/** Engine plan and the fail-closed patched graph for given upload refs. */
export function planGraph(prep: PreparedClip, refs: { imageRef: string; audioRef: string }): { plan: LipSyncPlan; patched: ComfyApiWorkflow } {
  const plan = prep.engine.plan({
    jobTag: prep.id,
    ...refs,
    audioDurationS: prep.src.wav.durationS,
    prompt: prep.prompt,
    negative: prep.negative,
    seed: prep.seed,
    aspect: prep.aspect,
    filenamePrefix: prep.filenamePrefix,
  });
  return { plan, patched: patchWorkflow(prep.workflow, prep.manifest, plan.values) };
}

/** Dry run: the gate result and the exact graph that would be queued (placeholder upload refs). No GPU, no uploads. */
export async function dryRunTalkingClip(input: CreateUgcClip) {
  const prep = await prepareTalkingClip(input);
  const { plan, patched } = planGraph(prep, { imageRef: `dry-run/${prep.src.portraitName}`, audioRef: `dry-run/${prep.src.takeFile}` });
  return {
    id: prep.id,
    experimental: prep.gate.experimental,
    unapprovedInputs: prep.gate.unapproved,
    pins: prep.gate.pins,
    recipe: { id: prep.manifest.id, version: prep.manifest.version, fingerprint: prep.manifest.fingerprint },
    benchmark: prep.benchmark ? { id: prep.benchmark.id, version: prep.benchmark.version } : null,
    conditioning: { source: prep.src.scene ? "scene" : "masterPortrait", file: prep.src.portraitName },
    take: { voiceId: prep.src.voice.id, file: prep.src.takeFile, durationS: prep.src.wav.durationS },
    seed: prep.seed,
    prompt: prep.prompt,
    expected: plan.expected,
    graph: patched,
  };
}
