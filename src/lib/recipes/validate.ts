/**
 * Fail-closed recipe patching. Adapted from Market Month
 * `src/brain/render/video-engines/comfy-h3/patch-workflow.ts` and
 * `assertWorkflowCompatible` in workflow-manifest.ts. Changes: generic
 * allow-listed targets (not H3-specific), and a partner/API node block.
 */
import { StudioError } from "@/lib/comfy/errors";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { computeWorkflowFingerprint } from "./fingerprint";

const PARTNER_CLASS_PATTERN =
  /(APINode|OpenAI|ElevenLabs|HeyGen|Gemini|BreezeTTS|FishSpeech|Claude|Runway|Kling|Partner|LtxApi|GemmaAPI)/i;

export function isDisallowedNodeClass(classType: string): boolean {
  return PARTNER_CLASS_PATTERN.test(classType);
}

export function assertNoPartnerNodes(workflow: ComfyApiWorkflow): void {
  for (const [id, node] of Object.entries(workflow)) {
    if (isDisallowedNodeClass(node.class_type)) {
      throw new StudioError(
        "validation",
        `Workflow node ${id} (${node.class_type}) looks like a partner/API node and is blocked (D-004).`,
      );
    }
  }
}

export function assertFingerprint(workflow: ComfyApiWorkflow, manifest: RecipeManifest): void {
  const live = computeWorkflowFingerprint(workflow, manifest.targets);
  if (live !== manifest.fingerprint) {
    throw new StudioError(
      "validation",
      `Recipe ${manifest.id} fingerprint mismatch (expected ${manifest.fingerprint.slice(0, 12)}…, got ${live.slice(0, 12)}…). Re-validate the workflow before running it.`,
    );
  }
}

export function patchWorkflow(
  workflow: ComfyApiWorkflow,
  manifest: RecipeManifest,
  values: Record<string, unknown>,
): ComfyApiWorkflow {
  assertNoPartnerNodes(workflow);
  assertFingerprint(workflow, manifest);
  const allowed = new Set(Object.keys(manifest.targets));
  for (const key of Object.keys(values)) {
    if (!allowed.has(key)) {
      throw new StudioError("validation", `Input "${key}" is not allow-listed on recipe ${manifest.id}.`);
    }
  }
  const next = JSON.parse(JSON.stringify(workflow)) as ComfyApiWorkflow;
  for (const [key, target] of Object.entries(manifest.targets)) {
    if (!(key in values)) continue;
    const node = next[target.node];
    if (!node || !node.inputs || !(target.input in node.inputs)) {
      throw new StudioError(
        "validation",
        `Recipe ${manifest.id} target "${key}" (${target.node}.${target.input}) is missing. Aborting.`,
      );
    }
    node.inputs[target.input] = values[key];
  }
  return next;
}
