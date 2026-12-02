import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { computeWorkflowFingerprint } from "@/lib/recipes/fingerprint";
import { assertNoPartnerNodes, isDisallowedNodeClass, patchWorkflow } from "@/lib/recipes/validate";
import { assertRecipeActive } from "@/lib/recipes/preflight";
import { LTX_A2V_TWO_STAGE } from "@/lib/lipsync/ltx-a2v";
import { getLipSyncEngine } from "@/lib/lipsync/engine";
import type { ComfyApiWorkflow, RecipeManifest } from "@/lib/comfy/types";
import { recipesRoot } from "@/lib/storage/roots";

function load(id: string): { manifest: RecipeManifest; workflow: ComfyApiWorkflow } {
  const dir = path.join(recipesRoot(), id);
  return {
    manifest: JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")) as RecipeManifest,
    workflow: JSON.parse(readFileSync(path.join(dir, "workflow.api.json"), "utf8")) as ComfyApiWorkflow,
  };
}
const link = (v: unknown) => (Array.isArray(v) ? (v[0] as string) : null);

function plannedGraph() {
  const { manifest, workflow } = load("ltx-2.5-a2v-two-stage");
  const plan = LTX_A2V_TWO_STAGE.plan({
    jobTag: "t",
    imageRef: "studio/ugc/t_portrait_ab.png",
    audioRef: "studio/ugc/t_audio_cd.wav",
    audioDurationS: 3.84,
    prompt: "A presenter speaks.",
    negative: "",
    seed: 42,
    aspect: "9:16",
    filenamePrefix: "studio/ugc/t/talk",
  });
  return { manifest, workflow, plan, g: patchWorkflow(workflow, manifest, plan.values) };
}

describe("ltx-2.5-a2v-two-stage recipe (official topology)", () => {
  it("is the default engine's recipe, local-only and fingerprint-locked", () => {
    const { manifest, workflow } = load("ltx-2.5-a2v-two-stage");
    expect(getLipSyncEngine().recipeId).toBe(manifest.id);
    expect(() => assertRecipeActive(manifest)).not.toThrow();
    expect(() => assertNoPartnerNodes(workflow)).not.toThrow();
    expect(computeWorkflowFingerprint(workflow, manifest.targets)).toBe(manifest.fingerprint);
  });

  it("routes the uploaded take through trim → audio VAE → frozen mask in BOTH stages", () => {
    const { g } = plannedGraph();
    expect(g["2"]!.inputs!.audio).toBe("studio/ugc/t_audio_cd.wav");
    expect(link(g["3"]!.inputs!.audio)).toBe("2");
    expect(link(g["14"]!.inputs!.audio)).toBe("3");
    for (const [maskNode, solid, concat] of [["16", "15", "17"], ["34", "33", "35"]] as const) {
      expect(link(g[maskNode]!.inputs!.samples)).toBe("14"); // original encoded audio, not stage-1 output
      expect(link(g[maskNode]!.inputs!.mask)).toBe(solid);
      expect(g[solid]!.inputs!.value).toBe(0);
      expect(link(g[concat]!.inputs!.audio_latent)).toBe(maskNode);
    }
  });

  it("decodes video only and muxes the original trimmed waveform (no generated audio)", () => {
    const { g } = plannedGraph();
    expect(Object.values(g).some((n) => n.class_type === "LTXVAudioVAEDecode")).toBe(false);
    expect(link(g["25"]!.inputs!.audio)).toBe("3");
    expect(link(g["24"]!.inputs!.samples)).toBe("41");
  });

  it("runs stage 1 at base size and stage 2 on the x2 upscaled latent with official samplers", () => {
    const { g } = plannedGraph();
    expect(g["12"]!.inputs).toMatchObject({ width: 544, height: 960, length: 89 });
    expect(g["3"]!.inputs!.duration).toBeCloseTo(89 / 24, 9);
    expect(g["19"]!.inputs!.sampler_name).toBe("euler_ancestral");
    expect(g["37"]!.inputs!.sampler_name).toBe("euler");
    expect(g["20"]!.inputs!.sigmas).toBe("1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0");
    expect(g["38"]!.inputs!.sigmas).toBe("0.909375, 0.725, 0.421875, 0.0");
    expect(g["18"]!.inputs!.cfg).toBe(1);
    expect(g["36"]!.inputs!.cfg).toBe(1);
    expect(link(g["31"]!.inputs!.samples)).toBe("23");
    expect(g["32"]!.inputs!.strength).toBe(1);
    expect(g["13"]!.inputs!.strength).toBe(0.7);
  });

  it("keeps the spoken words out of the prompt and seeds both stages", () => {
    const { g, plan } = plannedGraph();
    expect(g["9"]!.inputs!.text).toBe("A presenter speaks.");
    expect(g["21"]!.inputs!.noise_seed).toBe(42);
    expect(g["39"]!.inputs!.noise_seed).toBe(42);
    expect(plan.expected).toMatchObject({ frames: 89, width: 1088, height: 1920, fps: 24 });
  });

  it("does not mutate the checked-in recipe", () => {
    const { workflow } = plannedGraph();
    expect(workflow["26"]!.inputs!.filename_prefix).toBe("studio/ugc/talk");
    expect(workflow["2"]!.inputs!.audio).toBe("studio/ugc/placeholder.wav");
  });
});

describe("superseded CP3 recipe", () => {
  it("is kept for reproduction but refuses to run", () => {
    const { manifest, workflow } = load("ltx-2.5-talking-clip");
    expect(computeWorkflowFingerprint(workflow, manifest.targets)).toBe(manifest.fingerprint);
    expect(() => assertRecipeActive(manifest)).toThrow(/superseded/);
  });
  it("blocks LtxApi/GemmaAPI partner nodes", () => {
    expect(isDisallowedNodeClass("LtxApi25AudioToVideo")).toBe(true);
    expect(isDisallowedNodeClass("GemmaAPITextEncode")).toBe(true);
    expect(isDisallowedNodeClass("LTXVAudioVAEEncode")).toBe(false);
  });
});
