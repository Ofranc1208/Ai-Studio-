import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brandTopicEditorialPath, readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { defaultProfile, DEFAULT_BRANDS, brandTopicRulesText } from "@/lib/brands/brands";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { distinctTopics, exploreTopic, loadTopicBrief, loadUniversalTopicGuide, parseExplore, tooSimilar } from "./discover";

describe("topic discovery", () => {
  useTempLibrary();

  it("rejects a reply that is not three usable topics", () => {
    expect(parseExplore("not json")).toBeNull();
    expect(parseExplore('{"topics":["only one idea here that is long enough"]}')).toBeNull();
    expect(parseExplore('{"topics":[]}')).toBeNull();
  });

  it("keeps exactly three parsed topics", () => {
    const raw = `{"topics":[
      "Why vitamin D supplement prices vary so widely across retailers.",
      "Understanding the differences between vitamin D2 and vitamin D3 supplements.",
      "What vitamin D supplement labels reveal beyond the bottle price alone."
    ]}`;
    const r = parseExplore(raw);
    expect(r?.source).toBe("model");
    expect(r?.topics).toHaveLength(3);
  });

  it("drops duplicates so parseExplore can reject fewer than three", () => {
    const dup = "Why vitamin D supplement prices vary so widely across retailers.";
    expect(tooSimilar(dup, dup.replace("retailers", "stores"))).toBe(true);
    expect(distinctTopics([dup, dup, "What vitamin D supplement labels reveal beyond the bottle price alone."])).toHaveLength(2);
  });

  it("loads universal guide without topic card or legacy 05 sections", async () => {
    const g = await loadUniversalTopicGuide();
    expect(g).toMatch(/Illusion of novelty|novelty/i);
    expect(g).not.toMatch(/10-point topic score/i);
    expect(g).not.toContain("TOPIC CARD");
    expect(g).not.toMatch(/shown visually/i);
  });

  it("isolates brand editorial by brandId", async () => {
    const zPath = brandTopicEditorialPath("zynava");
    await mkdir(path.dirname(zPath), { recursive: true });
    await writeFile(zPath, "ZYNAVA_EDITORIAL_MARKER for topics only.", "utf8");
    const guide = await loadUniversalTopicGuide();
    const z = await readBrandTopicEditorial("zynava");
    const t = await readBrandTopicEditorial("the-last-guardian");
    expect(z).toContain("ZYNAVA_EDITORIAL_MARKER");
    expect(guide).not.toContain("ZYNAVA_EDITORIAL_MARKER");
    expect(t).not.toContain("ZYNAVA_EDITORIAL_MARKER");
  });

  it("assembles brief in order via loadTopicBrief", async () => {
    const id = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[0]!));
    const brief = await loadTopicBrief("zynava", id);
    const ti = brief.indexOf("BRAND IDENTITY");
    const tm = brief.indexOf("TOPIC METHODOLOGY");
    const json = brief.indexOf('{"topics"');
    expect(json).toBeGreaterThan(-1);
    expect(tm).toBeGreaterThan(json);
    expect(ti).toBeGreaterThan(tm);
    expect(brief).not.toMatch(/MAX CUT/);
  });

  it("sends preserved source through exploreTopic mock", async () => {
    let seen = "";
    const r = await exploreTopic(
      "Vitamin D supplements.",
      "Zynava",
      "zynava",
      "Name: Zynava",
      async (system, user) => {
        seen = system + "\n---\n" + user;
        return JSON.stringify({
          topics: [
            "Why vitamin D supplement prices vary so widely across retailers.",
            "Understanding the differences between vitamin D2 and D3 supplements.",
            "What vitamin D supplement labels reveal beyond the bottle price alone.",
          ],
        });
      },
    );
    expect(r.topics).toHaveLength(3);
    expect(seen).toContain("Vitamin D supplements.");
    expect(seen).toContain("SOURCE MATERIAL");
    expect(seen).not.toMatch(/reads a label, compares/);
  });
});
