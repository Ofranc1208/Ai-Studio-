import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { RecipeManifest } from "@/lib/comfy/types";
import { findInputFiles, inferRecipe, kindFromGraph, kindFromPrefix, readPngComfyMeta, referencesWithRoles, summarizeGraph, type ApiGraph } from "./graph";
import { layoutColumns, tidyForEditor, type UiWorkflow } from "./to-ui";

const dir = path.resolve(process.cwd(), "recipes");
const recipes = readdirSync(dir).map((id) => ({
  manifest: JSON.parse(readFileSync(path.join(dir, id, "manifest.json"), "utf8")) as RecipeManifest,
  workflow: JSON.parse(readFileSync(path.join(dir, id, "workflow.api.json"), "utf8")) as ApiGraph,
}));
const recipe = (id: string) => recipes.find((r) => r.manifest.id === id)!;

describe("summarizeGraph", () => {
  it("reads prompt, seed, steps, cfg, models and output of a Qwen edit graph", () => {
    const g = structuredClone(recipe("qwen-image-edit-2511-multiref").workflow);
    g["8"]!.inputs!.prompt = "Show her from the left.";
    g["13"]!.inputs!.seed = 1234;
    const s = summarizeGraph(g);
    expect(s.positive).toBe("Show her from the left.");
    expect(s.seed).toBe(1234);
    expect(s.steps).toBe(30);
    expect(s.cfg).toBe(4);
    expect(s.sampler).toBe("euler");
    expect(s.models.map((m) => m.file)).toContain("qwen_image_edit_2511_fp8mixed.safetensors");
    expect(s.outputs[0]).toMatchObject({ node: "15", class: "SaveImage" });
    // D10: the Qwen negative encoder is empty and no recipe input reaches it
    expect(s).toMatchObject({ negative: "", negativeState: "empty" });
  });

  it("D17: a zeroed negative is not reported as the positive prompt", () => {
    const g = structuredClone(recipe("z-image-turbo-portrait").workflow);
    const s = summarizeGraph(g);
    expect(s.positive).toMatch(/^Photorealistic portrait/);
    expect(s).toMatchObject({ negative: "", negativeState: "zeroed" });
  });

  it("reads a real negative, and says when a sampler has none", () => {
    const s = summarizeGraph(structuredClone(recipe("ltx-2.5-i2v").workflow));
    expect(s.negativeState).toBe("text");
    expect(s.negative).toMatch(/^pc game/);
    // both encoders filled: the negative is read from slot 1 of LTXVConditioning, never the positive
    const t = summarizeGraph(structuredClone(recipe("ltx-2.5-talking-clip").workflow));
    expect(t.positive).toMatch(/^The same person/);
    expect(t.negative).toMatch(/^pc game/);
    expect(summarizeGraph({ "1": { class_type: "KSampler", inputs: {} } }).negativeState).toBe("none");
  });

  it("reads both stages and the step count of a two-stage LTX graph", () => {
    const g = structuredClone(recipe("ltx-2.5-a2v-two-stage").workflow);
    g["9"]!.inputs!.text = "She speaks to camera.";
    const s = summarizeGraph(g);
    expect(s.stages).toHaveLength(2);
    expect(s.stages[1]!.steps).toBe(3);
    expect(s.positive).toBe("She speaks to camera.");
    expect(s.width).toBe(544);
    expect(s.frames).toBe(121);
    expect(s.fps).toBe(24);
  });
});

describe("references and roles", () => {
  it("multiref: without a recorded plan it says what each slot does, never a guess at what it held", () => {
    const { manifest, workflow } = recipe("qwen-image-edit-2511-multiref");
    const refs = referencesWithRoles(workflow, manifest, "keyframe");
    expect(refs.map((r) => r.nodeId)).toEqual(["1", "16", "18"]);
    expect(refs[0]!.role).toMatch(/^Image 1: sets the canvas and composition \(role not recorded\)$/);
    expect(refs[1]!.role).toBe("Image 2: conditioning reference (what it held was not recorded)");
    expect(refs.map((r) => r.role).join(" ")).not.toMatch(/angle/);
  });
  it("the role the reference plan recorded at submission wins over the slot description", () => {
    const { manifest, workflow } = recipe("qwen-image-edit-2511-multiref");
    const refs = referencesWithRoles(workflow, manifest, "keyframe", { image2: "Image 2 (conditioning only): scene master (s0): approved master of scene lot" });
    expect(refs[1]!.role).toBe("Image 2 (conditioning only): scene master (s0): approved master of scene lot");
    expect(refs[2]!.role).toMatch(/not recorded/);
  });
  it("labels the LTX start frame and dialogue audio", () => {
    const { manifest, workflow } = recipe("ltx-2.5-a2v-two-stage");
    const roles = referencesWithRoles(workflow, manifest, "talking-clip").map((r) => `${r.kind}:${r.role}`);
    expect(roles).toEqual(["image:Start frame (actor still)", "audio:Dialogue audio (approved voice take)"]);
  });
  it("falls back to a generic label without a recipe", () => {
    expect(referencesWithRoles(recipe("ltx-2.5-i2v").workflow, null, "other")[0]!.role).toMatch(/Reference image/);
    const inpaint = structuredClone(recipe("z-image-turbo-facelock-inpaint").workflow);
    inpaint["1"]!.inputs!.image = "a.png";
    inpaint["2"]!.inputs!.image = "m.png";
    expect(findInputFiles(inpaint).map((f) => f.kind)).toEqual(["image", "mask"]);
  });
});

describe("inferRecipe", () => {
  it("matches each recipe graph to itself, telling multiref from single reference", () => {
    for (const { manifest, workflow } of recipes) expect(inferRecipe(workflow, recipes)?.id, manifest.id).toBe(manifest.id);
  });
  it("returns null for an unrelated graph", () => {
    expect(inferRecipe({ "1": { class_type: "KSampler", inputs: {} } }, recipes)).toBeNull();
  });
});

describe("kindFromPrefix", () => {
  it("guesses what was made from the output prefix", () => {
    expect(kindFromPrefix("studio/scenes-bg/cin_cafe_front")).toBe("scene-plate");
    expect(kindFromPrefix("studio\\ugc\\talk")).toBe("talking-clip");
    expect(kindFromPrefix("studio/projects/p/s/broll")).toBe("broll-clip");
    expect(kindFromPrefix("studio/projects/p/s/x")).toBe("keyframe");
    expect(kindFromPrefix("elsewhere/x")).toBe("other");
  });
});

describe("kindFromGraph", () => {
  it("calls a video graph a clip, talking when it loads audio", () => {
    expect(kindFromGraph(recipe("ltx-2.5-a2v-two-stage").workflow, "studio/projects/p/x")).toBe("talking-clip");
    expect(kindFromGraph(recipe("ltx-2.5-i2v").workflow, "studio/projects/p/x")).toBe("broll-clip");
    expect(kindFromGraph(recipe("qwen-image-edit-2511-reference").workflow, "studio/projects/p/x")).toBe("keyframe");
  });
});

describe("readPngComfyMeta", () => {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    return Buffer.concat([len, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
  };
  it("extracts the prompt chunk ComfyUI embeds", () => {
    const graph = { "1": { class_type: "SaveImage", inputs: {} } };
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("tEXt", Buffer.concat([Buffer.from("prompt\0"), Buffer.from(JSON.stringify(graph))])), chunk("IEND", Buffer.alloc(0))]);
    expect(readPngComfyMeta(png).prompt).toEqual(graph);
  });
  it("returns nothing for other files", () => {
    expect(readPngComfyMeta(Buffer.from("not a png at all, really"))).toEqual({ prompt: null, workflow: null });
  });
});

describe("editor layout", () => {
  const node = (id: number, type = "X") => ({ id, type, pos: [0, 0] as [number, number], size: [200, 100] as [number, number] });
  it("puts sources left of what they feed and keeps nodes from overlapping", () => {
    const ui = { last_node_id: 3, last_link_id: 2, nodes: [node(3), node(2), node(1)], links: [[1, 1, 0, 2, 0, "IMAGE"], [2, 2, 0, 3, 0, "IMAGE"]] } as unknown as UiWorkflow;
    layoutColumns(ui);
    const x = (id: number) => ui.nodes.find((n) => n.id === id)!.pos[0];
    expect(x(1)).toBeLessThan(x(2));
    expect(x(2)).toBeLessThan(x(3));
  });
  it("titles reference nodes with their role and adds a note node", () => {
    const g = recipe("qwen-image-edit-2511-reference").workflow;
    const refs = referencesWithRoles(g, recipe("qwen-image-edit-2511-reference").manifest, "actor-angle");
    const ui = { last_node_id: 1, last_link_id: 0, nodes: [node(1, "LoadImage")], links: [] } as unknown as UiWorkflow;
    tidyForEditor(ui, { title: "How the studio made this", text: "facts", refs });
    expect(ui.nodes[0]!.title).toMatch(/^REFERENCE · Identity master/);
    expect(ui.nodes.at(-1)).toMatchObject({ type: "Note", widgets_values: ["facts"] });
  });
});