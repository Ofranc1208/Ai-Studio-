import { describe, expect, it } from "vitest";
import { cleanTitle, fallbackTitle, ideaReference, parseExplore, parseIdeas, startProject, suggestIdeas, suggestTitle } from "./start";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { listConfirmedTopics } from "@/lib/brands/topic-history";

describe("start-from-an-idea helpers", () => {
  it("falls back to a trimmed version of the idea", () => {
    expect(fallbackTitle("Make a video about whether sunny windows give you vitamin D")).toBe("Whether sunny windows give you vitamin D");
    expect(fallbackTitle("Why do cats purr?")).toBe("Why do cats purr");
    expect(fallbackTitle("   ")).toBe("New project");
    expect(fallbackTitle("a ".repeat(40)).length).toBeLessThanOrEqual(60);
  });
  it("cleans a model title", () => {
    expect(cleanTitle('Title: "Sunny Window Myth."\nextra')).toBe("Sunny Window Myth");
    expect(cleanTitle("")).toBe("");
    expect(cleanTitle("x".repeat(30) + " " + "y".repeat(50)).length).toBeLessThanOrEqual(60);
  });
  it("reads ideas from JSON or a plain list, max 3", () => {
    expect(parseIdeas('{"ideas":["Does a sunny window give vitamin D?","Is fortified milk enough?","Why does fish oil smell?","fourth one here"]}')).toHaveLength(3);
    expect(parseIdeas("1. Does a sunny window give vitamin D?\n2) Is fortified milk enough?\n- Why does fish oil smell?")).toEqual(["Does a sunny window give vitamin D?", "Is fortified milk enough?", "Why does fish oil smell?"]);
    expect(parseIdeas("nope")).toEqual([]);
  });
  it("uses the model title when it works and the trimmed idea when it fails", async () => {
    expect(await suggestTitle("sunny windows and vitamin D", "Zynava", async () => '"Sunny Window Myth"')).toEqual({ title: "Sunny Window Myth", source: "luna" });
    const bad = await suggestTitle("sunny windows and vitamin D", "Zynava", async () => { throw new Error("down"); });
    expect(bad.source).toBe("fallback");
    expect(bad.title).toBe("Sunny windows and vitamin D");
  });
  it("asks for ideas with the brand rules and survives a failing writer", async () => {
    let seen = "";
    const ok = await suggestIdeas("Zynava", ["Vitamin D game"], async (system, user) => { seen = system + user; return '{"ideas":["Does a sunny window give vitamin D?","Is milk enough?","Why do labels differ?"]}'; });
    expect(ok.ideas).toHaveLength(3);
    expect(seen).toContain("Zynava");
    expect(seen).toContain("Vitamin D game");
    const err = await suggestIdeas("Zynava", [], async () => { throw new Error("down"); });
    expect(err.source).toBe("error");
    expect(err.ideas).toEqual([]);
  });
  it("parses explore JSON and drops alternatives when keeping", () => {
    const raw = `{"assessment":"Clear and on-brand.","dimensions":{"brandFit":"Strong","clarity":"High"},"recommendation":"keep","alternatives":[{"topic":"ignore me","why":"n/a"}],"suggestedTitle":"Sunny Window Myth"}`;
    const r = parseExplore(raw);
    expect(r?.recommendation).toBe("keep");
    expect(r?.alternatives).toEqual([]);
    expect(r?.suggestedTitle).toBe("Sunny Window Myth");
    expect(parseExplore("not json")).toBeNull();
  });

  it("builds idea references from chosen sections, per brand, without a character cut", async () => {
    const z = await ideaReference("zynava");
    const b = await ideaReference("biznuvita");
    const c = await ideaReference("the-last-guardian");
    expect(z.profile).toBe("educational");
    expect(z.text).toContain("find the best price at Zynava");
    expect(z.text).toContain("HARD RULES");
    expect(z.text).toContain("Hook in the first 1-2 s");
    expect(z.text).toMatch(/100Topic/);
    expect(b.text).not.toMatch(/zynava/i);
    expect(c.profile).toBe("cinematic-short");
    expect(c.text).not.toMatch(/zynava|100Topic|medical advice/i);
  });
});

describe("startProject after explore confirm", () => {
  useTempLibrary();

  it("uses the explore title and records topic history without a second title call", async () => {
    const chat = async () => {
      throw new Error("should not ask for title");
    };
    const { project, titleSource } = await startProject("Does a sunny window give you vitamin D?", "zynava", "Zynava", {
      displayName: "Sunny Window Myth",
      skipTitleLlm: true,
      chat,
    });
    expect(titleSource).toBe("explore");
    expect(project.displayName).toBe("Sunny Window Myth");
    expect(project.brief?.topic).toContain("sunny window");
    const hist = await listConfirmedTopics("zynava");
    expect(hist.some((h) => h.projectId === project.id)).toBe(true);
  });
});
