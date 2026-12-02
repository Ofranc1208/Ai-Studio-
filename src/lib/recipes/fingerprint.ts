/**
 * Workflow fingerprint v2: SHA-256 over the canonical graph (node ids, class
 * types, every input value and every link), with run-time patch values
 * blanked. v1 (adapted from Market Month `comfy-h3/workflow-manifest.ts`)
 * only hashed model/sampler keys, so it missed changes to ManualSigmas,
 * strengths, noise masks and wiring (CP3b audit finding A-07).
 */
import { createHash } from "node:crypto";
import type { ComfyApiWorkflow, RecipePatchTarget } from "@/lib/comfy/types";

export const FINGERPRINT_VERSION = 2;

/** Inputs that legitimately vary per run and never define the recipe. */
export const FREE_INPUT_KEYS = new Set([
  "text",
  "seed",
  "noise_seed",
  "filename_prefix",
  "image",
  "audio",
  "width",
  "height",
  "length",
  "duration",
  "start_index",
]);

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = canonical((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function computeWorkflowFingerprint(
  workflow: ComfyApiWorkflow,
  targets: Record<string, RecipePatchTarget> = {},
): string {
  const patched = new Set(Object.values(targets).map((t) => `${t.node}::${t.input}`));
  const nodes: Record<string, unknown> = {};
  for (const id of Object.keys(workflow).sort()) {
    const node = workflow[id]!;
    const inputs: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node.inputs ?? {})) {
      const isLink = Array.isArray(value) && value.length === 2 && typeof value[0] === "string";
      if (!isLink && (FREE_INPUT_KEYS.has(key) || patched.has(`${id}::${key}`))) {
        inputs[key] = "<run-time>";
      } else {
        inputs[key] = value;
      }
    }
    nodes[id] = { class_type: node.class_type, inputs };
  }
  return createHash("sha256")
    .update(JSON.stringify(canonical({ v: FINGERPRINT_VERSION, nodes })))
    .digest("hex");
}
