import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brandTopicEditorialPath, readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { defaultProfile, DEFAULT_BRANDS, brandTopicRulesText } from "@/lib/brands/brands";
import { StudioError } from "@/lib/comfy/errors";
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
    expect(g).toContain("overlooked food or lifestyle route");
    expect(g).toContain("experiment or tracking approach");
    expect(g.match(/overlooked food or lifestyle route/g)).toHaveLength(1);
    expect(g).not.toMatch(/Angle families/);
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

  it("includes approved business knowledge when active", async () => {
    const { savePendingResearch, approvePendingResearch } = await import("@/lib/brands/business-knowledge");
    const { saveBrandProfile } = await import("@/lib/brands/store");
    await saveBrandProfile("zynava", { website: "https://zynava.com" });
    const pad = "x ".repeat(300);
    const md = `# Zynava\n${pad}\n## A. Core Business Profile\nZynava.\n## B. Audience and Market Intelligence\nAdults.\n## C. Creative and Content Intelligence\nEducation.\n## D. AI-Ready Business Knowledge Summary\n### D.1 Company and offering\nCOMPANY_IDENTITY free comparison.\n### D.2 Audience segments and motivations\nAUDIENCE_PSYCHOLOGY curious adults.\n### D.3 Customer journey and objections\nResearch.\n### D.4 Brand voice and positioning\nCalm.\n### D.5 Creative and educational opportunities\nEducation, entertainment, and brand awareness. CREATIVE_TERRITORIES.\n### D.6 Content pillars\nCONTENT_PILLARS science and everyday mysteries.\n### D.7 Editorial restrictions and verification rules\nNo fake prices. MANDATORY_RESTRICTIONS.\n## E. Supporting Sources and Owner Confirmation Checklist\n### Source register\n1\n### Owner confirmation checklist\n- ok`;
    await savePendingResearch("zynava", md);
    await approvePendingResearch("zynava", "Owner");
    const brief = await loadTopicBrief("zynava", brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[0]!)));
    expect(brief).toContain("APPROVED BUSINESS KNOWLEDGE");
    for (const marker of ["COMPANY_IDENTITY", "AUDIENCE_PSYCHOLOGY", "CREATIVE_TERRITORIES", "CONTENT_PILLARS", "MANDATORY_RESTRICTIONS", "No fake prices"]) {
      expect(brief).toContain(marker);
    }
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
    expect(seen).toContain("OWNER CREATIVE DIRECTION");
    expect(seen).not.toContain("STORY CONCEPT");
    expect(seen).toContain("SOURCE MATERIAL");
    expect(seen).not.toMatch(/reads a label, compares/);
  });

  it("sends a long story as the concept to mine, not a short direction", async () => {
    const story = `${"A shopper compares two bottles that make the same promise. ".repeat(12)}The discovery is the serving line, not a new ingredient.`;
    let seen = "";
    await exploreTopic(story, "Zynava", "zynava", "Name: Zynava", async (_system, user) => {
      seen = user;
      return JSON.stringify({
        topics: [
          "Why two bottles with the same promise disagree once the serving line is visible.",
          "What the serving line changes about a comparison that started on the front label.",
          "How a familiar bottle can hide the real comparison until it is turned over.",
        ],
      });
    });
    expect(seen).toContain("STORY CONCEPT");
    expect(seen).toContain(story);
    expect(seen).not.toContain("OWNER CREATIVE DIRECTION");
  });

  it("explores with empty owner input when approved business knowledge exists", async () => {
    const { savePendingResearch, approvePendingResearch } = await import("@/lib/brands/business-knowledge");
    const { saveBrandProfile } = await import("@/lib/brands/store");
    await saveBrandProfile("zynava", { website: "https://zynava.com" });
    const pad = "x ".repeat(300);
    const md = `# Zynava\n${pad}\n## A. Core Business Profile\nZynava.\n## B. Audience and Market Intelligence\nAdults.\n## C. Creative and Content Intelligence\nEducation.\n## D. AI-Ready Business Knowledge Summary\n### D.1 Company and offering\nCOMPANY_HANDOFF.\n### D.2 Audience segments and motivations\nShoppers.\n### D.3 Customer journey and objections\nResearch.\n### D.4 Brand voice and positioning\nCalm.\n### D.5 Creative and educational opportunities\nCREATIVE_TERRITORIES.\n### D.6 Content pillars\nCONTENT_PILLARS.\n### D.7 Editorial restrictions and verification rules\nNo fake prices.\n## E. Supporting Sources and Owner Confirmation Checklist\n### Source register\n1\n### Owner confirmation checklist\n- ok`;
    await savePendingResearch("zynava", md);
    await approvePendingResearch("zynava", "Owner");

    let seen = "";
    const r = await exploreTopic("", "Zynava", "zynava", brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[0]!)), async (system, user) => {
      seen = `${system}\n---\n${user}`;
      return JSON.stringify({
        topics: [
          "Why two supplement bottles with the same front claim can disagree once you read the serving size.",
          "What a facts panel shows that the front label leaves out when you compare products.",
          "How unit wording on a label can make amounts harder to compare at a glance.",
        ],
      });
    });
    expect(r.topics).toHaveLength(3);
    expect(seen).toContain("APPROVED BUSINESS KNOWLEDGE");
    expect(seen).toContain("CREATIVE_TERRITORIES");
    expect(seen).toContain("approved business knowledge");
    expect(seen).not.toContain('"""\n\n"""');
  });

  it("reports a budget refusal instead of an unreachable model", async () => {
    const result = await exploreTopic("Vitamin D supplements.", "Zynava", "zynava", "", async () => {
      throw new StudioError("validation", "This topics call could cost up to $1.20, over the $1.00 limit.");
    });
    expect(result.source).toBe("error");
    expect(result.reason).toBe("budget");
    expect(result.note).toMatch(/could cost/);
    expect(result.note).not.toMatch(/could not be reached/);
    expect(result.topics).toEqual([]);
  });
});
