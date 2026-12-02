import { describe, expect, it } from "vitest";
import { computeWorkflowFingerprint } from "./fingerprint";
import type { ComfyApiWorkflow } from "@/lib/comfy/types";
import { assertNoPartnerNodes, patchWorkflow } from "./validate";
import { StudioError } from "@/lib/comfy/errors";
import type { RecipeManifest } from "@/lib/comfy/types";

const workflow: ComfyApiWorkflow = {
  "57:28": { class_type: "UNETLoader", inputs: { unet_name: "z_image_turbo_bf16.safetensors" } },
  "57:3": { class_type: "KSampler", inputs: { seed: 1, steps: 8, cfg: 1, sampler_name: "res_multistep", scheduler: "simple", denoise: 1 } },
  "9": { class_type: "SaveImage", inputs: { filename_prefix: "x" } },
};

const manifest: RecipeManifest = {
  id: "demo",
  version: "1",
  title: "Demo",
  description: "",
  fingerprint: computeWorkflowFingerprint(workflow),
  requiredNodes: ["UNETLoader", "KSampler", "SaveImage"],
  requiredModels: [],
  modelIds: ["z-image-turbo"],
  targets: { seed: { node: "57:3", input: "seed" }, prefix: { node: "9", input: "filename_prefix" } },
};

describe("fingerprint", () => {
  it("is stable for the same graph", () => {
    expect(computeWorkflowFingerprint(workflow)).toBe(computeWorkflowFingerprint(structuredClone(workflow)));
  });
  it("changes when a pinned model input changes", () => {
    const other = structuredClone(workflow);
    other["57:28"]!.inputs!.unet_name = "other.safetensors";
    expect(computeWorkflowFingerprint(other)).not.toBe(computeWorkflowFingerprint(workflow));
  });
  it("does not change when an unpinned prompt-like field changes", () => {
    const other = structuredClone(workflow);
    other["9"]!.inputs!.filename_prefix = "changed";
    expect(computeWorkflowFingerprint(other)).toBe(computeWorkflowFingerprint(workflow));
  });
});

describe("patchWorkflow", () => {
  it("patches only allow-listed targets", () => {
    const next = patchWorkflow(workflow, manifest, { seed: 99, prefix: "studio" });
    expect(next["57:3"]!.inputs!.seed).toBe(99);
    expect(next["9"]!.inputs!.filename_prefix).toBe("studio");
    expect(workflow["57:3"]!.inputs!.seed).toBe(1);
  });
  it("fails closed on unknown inputs", () => {
    expect(() => patchWorkflow(workflow, manifest, { surprise: true })).toThrow(StudioError);
  });
  it("fails closed on fingerprint drift", () => {
    const drifted = { ...manifest, fingerprint: "0".repeat(64) };
    expect(() => patchWorkflow(workflow, drifted, { seed: 2 })).toThrow(/fingerprint/);
  });
  it("fails closed when a target node is missing", () => {
    const broken = structuredClone(workflow);
    delete broken["9"];
    const fp = computeWorkflowFingerprint(broken);
    const man = { ...manifest, fingerprint: fp };
    expect(() => patchWorkflow(broken, man, { prefix: "x" })).toThrow(/missing/i);
  });
  it("blocks partner API nodes", () => {
    const dirty: ComfyApiWorkflow = { ...workflow, "99": { class_type: "GeminiImage2Node", inputs: {} } };
    expect(() => assertNoPartnerNodes(dirty)).toThrow(/partner\/API/);
  });
  it("blocks LtxApi and GemmaAPI nodes", () => {
    const dirty: ComfyApiWorkflow = { ...workflow, "99": { class_type: "LtxApi25AudioToVideo", inputs: {} } };
    expect(() => assertNoPartnerNodes(dirty)).toThrow(/partner\/API/);
    const dirty2: ComfyApiWorkflow = { ...workflow, "99": { class_type: "GemmaAPITextEncode", inputs: {} } };
    expect(() => assertNoPartnerNodes(dirty2)).toThrow(/partner\/API/);
  });
});

describe("fingerprint v2 coverage (CP3b A-07)", () => {
  const g: ComfyApiWorkflow = {
    "20": { class_type: "ManualSigmas", inputs: { sigmas: "1.0, 0.5, 0.0" } },
    "13": { class_type: "LTXVImgToVideoInplace", inputs: { strength: 0.7, latent: ["12", 0] } },
    "9": { class_type: "CLIPTextEncode", inputs: { text: "a" } },
  };
  it("changes when sigmas, strengths or wiring change", () => {
    const base = computeWorkflowFingerprint(g);
    const s = structuredClone(g);
    s["20"]!.inputs!.sigmas = "1.0, 0.0";
    const st = structuredClone(g);
    st["13"]!.inputs!.strength = 1;
    const w = structuredClone(g);
    w["13"]!.inputs!.latent = ["99", 0];
    expect(new Set([base, computeWorkflowFingerprint(s), computeWorkflowFingerprint(st), computeWorkflowFingerprint(w)]).size).toBe(4);
  });
  it("ignores declared run-time targets", () => {
    const t = structuredClone(g);
    t["20"]!.inputs!.sigmas = "other";
    const targets = { sig: { node: "20", input: "sigmas" } };
    expect(computeWorkflowFingerprint(t, targets)).toBe(computeWorkflowFingerprint(g, targets));
  });
});
