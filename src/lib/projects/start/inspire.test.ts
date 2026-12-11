import { afterEach, describe, expect, it, vi } from "vitest";
import * as providers from "@/lib/cost/providers";
import { appendConfirmedTopic } from "@/lib/brands/topic-history";
import { createProject } from "@/lib/projects/store";
import { appendCreativeTrace } from "@/lib/projects/start/trace";
import { inspireHistoryBlock } from "@/lib/brands/used-topics";
import { writeProject } from "@/lib/projects/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { loadInspireBrief, inspireUserMessage } from "./inspire-files/brief";
import { inspireTopic, parseInspire } from "./inspire";

const format = { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 };

const ENV_KEYS = ["STUDIO_OPENAI_ENABLED", "OPENAI_API_KEY", "STUDIO_DIRECTOR_TOPICS_MODEL"] as const;
const saved: Record<string, string | undefined> = {};

function stubEnv(values: Record<string, string | undefined>) {
  for (const k of ENV_KEYS) {
    if (!(k in saved)) saved[k] = process.env[k];
  }
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const k of ENV_KEYS) {
    if (k in saved) {
      const v = saved[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
      delete saved[k];
    }
  }
});

const STORY = `A shopper stands in the aisle with two bottles that make the same promise. The front of each one is confident, and the price looks like the comparison. She turns the first bottle over and finds a serving line that does not match the second bottle at all. The amount per serving, the unit, and how many servings fit in the container all change what the front seemed to say. The discovery is not a new ingredient. It is that the comparison was never on the front. The payoff is a habit: read the serving line before trusting the headline on the label. That question can be checked against the label rules. Nothing here is a study, a price, or a personal result. She notices the same pattern on a third bottle, then a fourth, and the aisle starts to look less like a menu of different products and more like a set of labels that only become comparable once they are turned around.`;

describe("topic inspire", () => {
  useTempLibrary();

  it("parses a story concept and keeps paragraphs", () => {
    const raw = JSON.stringify({ concept: `${STORY}\n\nShe puts both bottles back and checks the serving line first.` });
    const r = parseInspire(raw);
    expect(r?.source).toBe("model");
    expect(r?.direction).toContain("serving line");
    expect(r?.direction).toContain("\n\n");
  });

  it("rejects invalid inspire json and a short model sentence", () => {
    expect(parseInspire("not json")).toBeNull();
    expect(parseInspire('{"direction":"Why everyday protein myths hide what labels actually measure."}')).toBeNull();
    expect(parseInspire('{"concept":"short"}')).toBeNull();
  });

  it("returns off when the model is not configured", async () => {
    const prev = process.env.STUDIO_OPENAI_ENABLED;
    const prevKey = process.env.OPENAI_API_KEY;
    delete process.env.STUDIO_OPENAI_ENABLED;
    delete process.env.OPENAI_API_KEY;
    delete process.env.STUDIO_GEMINI_ENABLED;
    delete process.env.GEMINI_API_KEY;
    const r = await inspireTopic("Zynava", "zynava", "");
    if (prev === undefined) delete process.env.STUDIO_OPENAI_ENABLED;
    else process.env.STUDIO_OPENAI_ENABLED = prev;
    if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevKey;
    expect(r.source).toBe("off");
    expect(r.direction).toBe("");
  });

  it("uses mocked chat and does not require a live model", async () => {
    const r = await inspireTopic("Zynava", "zynava", "Brand voice.", async () => JSON.stringify({ concept: STORY }));
    expect(r.source).toBe("model");
    expect(r.direction).toContain("serving line");
  });

  it("exercises chatFor routing for topicInspire via mocked OpenAI (no live API)", async () => {
    stubEnv({ STUDIO_OPENAI_ENABLED: "true", OPENAI_API_KEY: "test-key-not-real", STUDIO_DIRECTOR_TOPICS_MODEL: "gpt-6.2-astra" });
    vi.spyOn(providers, "openAiResponse").mockResolvedValue({ text: JSON.stringify({ concept: STORY }), usage: null });
    const r = await inspireTopic("Zynava", "zynava", "");
    expect(r.source).toBe("model");
    expect(r.direction).toContain("serving line");
    expect(r.model).toBe("gpt-6.2-astra");
  });

  it("builds inspire history with confirmed and project titles only", async () => {
    await appendConfirmedTopic("zynava", { topic: "Confirmed fish oil angle for labels", title: "Fish", projectId: "fish" });
    const same = await createProject({ id: "fish", displayName: "Fish", brandId: "zynava", format, brief: { topic: "Confirmed fish oil angle for labels" } });
    same.renders = [{ version: 1, file: "fish.mp4", sha256: "abc", at: "2026-12-10T00:00:00.000Z", preview: false, edlFile: "fish.json" }];
    await writeProject(same);
    await createProject({ id: "draft", displayName: "Draft", brandId: "zynava", format, brief: { topic: "Draft blender price check topic" } });
    await appendCreativeTrace({
      kind: "inspire",
      brandId: "zynava",
      direction: "A long vitamin story body that must not replay in the next inspire user message.",
    });
    const block = await inspireHistoryBlock("zynava");
    expect(block).toContain("ALREADY MADE FOR THIS BRAND");
    expect(block).toContain("completed production");
    expect(block).toContain("fish oil");
    expect(block.match(/fish oil/g)).toHaveLength(1);
    expect(block).toContain("blender");
    expect(block).toContain("in progress");
    expect(block).not.toContain("vitamin story body");
    expect(block).not.toMatch(/choose a different/i);
  });

  it("assembles an inspire prompt without the three-topic contract", async () => {
    stubEnv({ STUDIO_OPENAI_ENABLED: "true", OPENAI_API_KEY: "test-key-not-real", STUDIO_DIRECTOR_TOPICS_MODEL: "gpt-6.2-astra" });
    const spy = vi.spyOn(providers, "openAiResponse").mockResolvedValue({
      text: JSON.stringify({ concept: STORY }),
      usage: null,
    });
    const result = await inspireTopic("Zynava", "zynava", "Calm brand voice.", undefined, "Steer toward label literacy.");
    expect(result.source).toBe("model");
    const sent = spy.mock.calls[0]?.[0] as { instructions: string; text: string };
    expect(sent.instructions.indexOf("Calm brand voice.")).toBeLessThan(sent.instructions.indexOf("Write one fascinating"));
    expect(sent.instructions).toContain("A fascinating fact may be the whole piece");
    expect(sent.instructions).not.toContain("several different invitations");
    expect(sent.text).not.toContain("several different invitations");
    expect(sent.instructions).not.toContain("These tools are not required steps");
    expect(sent.instructions).not.toContain("Writer's toolbox");
    expect(sent.instructions).not.toContain("Illusion of novelty");
    expect(sent.instructions).not.toMatch(/not the default/i);
    expect(sent.instructions).not.toMatch(/pineapple|sisters|nine-step|eleven-step/i);
    expect(sent.instructions).toContain("FACTUAL RESPONSIBILITY");
    expect(sent.instructions).not.toMatch(/exactly three/i);
    expect(sent.instructions).not.toContain("three headline-level");
    expect(sent.instructions).not.toContain("overlooked food or lifestyle route");
    expect(sent.instructions).not.toContain("Three picks must contrast");
    expect(sent.text).toContain("OWNER DIRECTION");
    expect(sent.text).toContain("Steer toward label literacy.");
    expect(sent.text).toContain("Task: Write one story.");
    expect(sent.text).not.toMatch(/choose a different/i);
    expect(sent.instructions).not.toContain("Story telling rference");
    expect(sent.instructions).not.toContain("MAX CUT");
    const brief = await loadInspireBrief("zynava", "Calm brand voice.");
    const user = await inspireUserMessage("Zynava", "zynava", "Steer toward label literacy.");
    expect(brief).toBe(sent.instructions);
    expect(user).toBe(sent.text);
  });
});