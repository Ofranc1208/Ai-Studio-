import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brandTopicRulesText, defaultProfile, DEFAULT_BRANDS } from "@/lib/brands/brands";
import { approvePendingResearch, savePendingResearch } from "@/lib/brands/business-knowledge/store";
import { brandTopicEditorialPath } from "@/lib/brands/topic-editorial";
import { saveBrandProfile } from "@/lib/brands/store";
import { appendCreativeTrace } from "@/lib/projects/start/trace";
import { inspireUserMessage, loadInspireBrief } from "@/lib/projects/start/inspire-files/brief";
import { exploreUserMessage, loadTopicBrief } from "@/lib/projects/start/discover-files/brief";
import { assembleEvalBrief, loadEvalProtocol } from "@/lib/projects/start/evaluate-files/brief";
import { pickRecommendation } from "@/lib/projects/start/evaluate-files/scoring";
import { scoreTopics } from "@/lib/projects/start/evaluate";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { pendingPath } from "@/lib/brands/business-knowledge/paths";
import { readdirSync, readFileSync, statSync } from "node:fs";

const MISSION_MARKER = "primary creative universe";
const MISSION_SNIPPET = "should not continually displace";

const PILLAR_FIXTURE = `# Zynava
${"pad. ".repeat(200)}
## A. Core Business Profile
Zynava site. [OFFICIAL]
## B. Audience and Market Intelligence
Shoppers. [INFERENCE]
## C. Creative and Content Intelligence
Angles. [PROPOSED]
## D. AI-Ready Business Knowledge Summary
### D.1 Company and offering
[OWNER] ZYNAVA_FIXTURE_IDENTITY free supplement comparison.

### D.2 Audience segments and motivations
[OWNER] ZYNAVA_FIXTURE_AUDIENCE curious label readers.

### D.3 Customer journey and objections
[PROPOSED] Journey tables are archival only.

### D.4 Brand voice and positioning
[OWNER] Calm smart-friend voice.

### D.5 Creative and educational opportunities
[PROPOSED] Pillar mission everyday humans first. PILLAR_WIDEN_MARKER widen territory.

### D.6 Content pillars
[PROPOSED] Pillar A puzzles; Pillar B no supplement required.

### D.7 Editorial restrictions and verification rules
[OWNER] ZYNAVA_FIXTURE_RESTRICTION no fake prices.
UNTYPED_D7_PARAGRAPH must never reach prompts.

## E. Supporting Sources and Owner Confirmation Checklist
### Source register
1 — https://zynava.com/ — official
### Owner confirmation checklist
- ok
`;

async function installZynavaEditorial() {
  const seed = await readFile(path.join(process.cwd(), "docs/reference/seeds/topic-editorial/zynava.md"), "utf8");
  const file = brandTopicEditorialPath("zynava");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, seed, "utf8");
}

describe("creative mission governance", () => {
  useTempLibrary();

  async function withFixtureResearch() {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    await saveBrandProfile("biznuvita", { website: "https://biznuvita.com", name: "Biznuvita" });
    await installZynavaEditorial();
    await savePendingResearch("zynava", PILLAR_FIXTURE);
    await approvePendingResearch("zynava", "Owner");
    await savePendingResearch("biznuvita", PILLAR_FIXTURE.replace(/Zynava/g, "Biznuvita").replace(/zynava/g, "biznuvita").replace(/ZYNAVA/g, "BIZNUVITA"));
    await approvePendingResearch("biznuvita", "Owner");
    const bPath = brandTopicEditorialPath("biznuvita");
    await mkdir(path.dirname(bPath), { recursive: true });
    await writeFile(bPath, "# Biz\n\nBIZNUVITA_UNIQUE_MISSION editorial only.", "utf8");
  }

  it("sends one creative mission and facts-only company knowledge to Inspire, Explore, and Evaluate", async () => {
    await withFixtureResearch();
    const identity = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[0]!));
    const inspire = await loadInspireBrief("zynava", identity);
    const explore = await loadTopicBrief("zynava", identity);
    const evalBrief = await assembleEvalBrief({
      idea: "A vitamin story.",
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: identity,
      topics: ["Title one about labels.", "Title two about minerals.", "Title three about history."],
    });
    for (const text of [inspire, explore, evalBrief.user]) {
      expect(text).toContain(MISSION_MARKER);
      expect(text).toContain(MISSION_SNIPPET);
      expect(text).toContain("BRAND TOPIC EDITORIAL (the creative mission)");
      expect(text).not.toMatch(/may widen/i);
      expect(text).not.toContain("PILLAR_WIDEN_MARKER");
      expect(text).not.toContain("[PROPOSED]");
      expect(text).not.toContain("UNTYPED_D7_PARAGRAPH");
      expect(text).not.toMatch(/### D\.5/);
      expect(text).not.toMatch(/### D\.6/);
      expect(text).not.toContain("Pillar A");
    }
    expect(evalBrief.system).not.toMatch(/may widen/i);
    expect(evalBrief.system).toContain("brand (25%)");
    expect(inspire).toContain("ZYNAVA_FIXTURE_IDENTITY");
    expect(inspire).toContain("ZYNAVA_FIXTURE_RESTRICTION");
    expect(inspire).toContain("FACTUAL RESPONSIBILITY");
    expect(inspire).not.toContain("BIZNUVITA_UNIQUE_MISSION");
    const bizIdentity = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[1]!));
    const bizInspire = await loadInspireBrief("biznuvita", bizIdentity);
    expect(bizInspire).toContain("BIZNUVITA_UNIQUE_MISSION");
    expect(bizInspire).not.toContain(MISSION_MARKER);
  });

  it("ignores divergent pending research until approval, then keeps pillars out of prompts", async () => {
    await withFixtureResearch();
    const identity = brandTopicRulesText(defaultProfile(DEFAULT_BRANDS[0]!));
    const before = await loadInspireBrief("zynava", identity);
    const divergent = PILLAR_FIXTURE.replace("PILLAR_WIDEN_MARKER", "PENDING_ONLY_WIDEN_MISSION");
    await writeFile(pendingPath("zynava"), divergent, "utf8");
    const during = await loadInspireBrief("zynava", identity);
    expect(during).toBe(before);
    await approvePendingResearch("zynava", "Owner");
    const after = await loadInspireBrief("zynava", identity);
    expect(after).not.toContain("PENDING_ONLY_WIDEN_MISSION");
    expect(after).toContain(MISSION_MARKER);
  });

  it("does not replay full inspire stories in the next user message", async () => {
    await withFixtureResearch();
    const vitaminBody = "A long vitamin supplement narrative that must not be copied into the user message block.";
    await appendCreativeTrace({ kind: "inspire", brandId: "zynava", direction: vitaminBody });
    const user = await inspireUserMessage("Zynava", "zynava");
    expect(user).toContain("ALREADY MADE FOR THIS BRAND");
    expect(user).not.toContain(vitaminBody);
    expect(user).not.toMatch(/choose a different/i);
    expect(user).not.toMatch(/Recent suggestions/i);
  });

  it("loads Sol rubric with the no-mention rule and enforces brand floor", async () => {
    const protocol = await loadEvalProtocol();
    expect(protocol).toMatch(/brand mention is not required/i);
    const topics = ["One title.", "Two title.", "Three title."] as [string, string, string];
    const row = (brand: number) => ({
      id: "01",
      curiosity: 5,
      audience: 5,
      engagement: 5,
      novelty: 5,
      value: 5,
      brand,
      curiosityNote: "n",
      audienceNote: "n",
      engagementNote: "n",
      noveltyNote: "n",
      valueNote: "n",
      brandNote: "n",
      eligible: true,
      credibilityNote: "ok",
      assessment: "Assessment for 01 only.",
    });
    const cobbler = JSON.stringify({
      evaluations: [
        { ...row(1), id: "01" },
        { ...row(1), id: "02", assessment: "Assessment for 02 only." },
        { ...row(1), id: "03", assessment: "Assessment for 03 only." },
      ],
      comparison: "diagnostic",
    });
    expect(scoreTopics(topics, cobbler)?.recommendedId).toBeNull();
    const ok = JSON.stringify({
      evaluations: [{ ...row(5), id: "01" }, { ...row(3), id: "02", assessment: "Assessment for 02 only." }, { ...row(3), id: "03", assessment: "Assessment for 03 only." }],
      comparison: "diagnostic",
    });
    expect(scoreTopics(topics, ok)?.topics[0]?.eligible).toBe(true);
    expect(pickRecommendation(scoreTopics(topics, ok)!.topics)).toBe("01");
  });

  /** Phrases from the old creative missions. None may reach a Studio request or a universal protocol again. */
  const FORBIDDEN = [
    /may widen/i,
    /choose a different/i,
    /Recent suggestions/i,
    /Pillar/,
    /### D\.3/,
    /### D\.5/,
    /### D\.6/,
    /\[PROPOSED\]/,
    /\[INFERENCE\]/,
    /other channels/i,
    /recent creative territory/i,
    /or entertainment value/i,
    /or entertainment story/i,
  ];
  const UNIVERSAL_FILES = [
    "docs/reference/05-topic-selection.md",
    "docs/reference/12-topic-evaluation.md",
    "docs/reference/13-research-brief.md",
    "docs/reference/WRITER_PACK.md",
  ];

  async function assembled(brandId: "zynava" | "biznuvita") {
    const profile = defaultProfile(DEFAULT_BRANDS.find((b) => b.id === brandId)!);
    const identity = brandTopicRulesText(profile);
    const story = "STORY_FIXTURE: a short educational story.";
    const evalBrief = await assembleEvalBrief({
      idea: story,
      brandName: profile.name,
      brandId,
      brandIdentityText: identity,
      topics: ["Title one.", "Title two.", "Title three."],
    });
    return {
      inspireSystem: await loadInspireBrief(brandId, identity),
      inspireUser: await inspireUserMessage(profile.name, brandId),
      exploreSystem: await loadTopicBrief(brandId, identity),
      exploreUser: exploreUserMessage(profile.name, [], story),
      evaluateSystem: evalBrief.system,
      evaluateUser: evalBrief.user,
    };
  }

  it("keeps the assembled Astra and Sol requests identical to the reviewed golden files", async () => {
    await withFixtureResearch();
    const requests = await assembled("zynava");
    for (const [name, text] of Object.entries(requests)) {
      await expect(text).toMatchFileSnapshot(`./__golden__/zynava.${name}.txt`);
    }
  });

  it("blocks every old mission phrase from requests and universal protocols", async () => {
    await withFixtureResearch();
    const texts: Array<[string, string]> = [];
    for (const brandId of ["zynava", "biznuvita"] as const) {
      for (const [name, text] of Object.entries(await assembled(brandId))) texts.push([`${brandId}.${name}`, text]);
    }
    for (const file of UNIVERSAL_FILES) texts.push([file, readFileSync(path.join(process.cwd(), file), "utf8")]);
    for (const [name, text] of texts) {
      for (const phrase of FORBIDDEN) expect(text, `${name} contains ${phrase}`).not.toMatch(phrase);
    }
  });

  it("keeps company subjects out of universal rules", () => {
    const companies = DEFAULT_BRANDS.map((b) => new RegExp(b.id, "i"));
    for (const file of UNIVERSAL_FILES) {
      const text = readFileSync(path.join(process.cwd(), file), "utf8");
      for (const word of [...companies, /supplement/i, /vitamin/i]) expect(text, `${file} names ${word}`).not.toMatch(word);
    }
  });

  it("isolates the second company: its requests carry its own editorial and nothing of Zynava's", async () => {
    await withFixtureResearch();
    const biz = await assembled("biznuvita");
    const zyn = await assembled("zynava");
    for (const [name, text] of Object.entries(biz)) {
      if (name.endsWith("System") || name === "evaluateUser") expect(text, name).toContain(name === "evaluateSystem" ? "brand (25%)" : "BIZNUVITA_UNIQUE_MISSION");
      expect(text, name).not.toMatch(/Zynava/i);
      expect(text, name).not.toContain(MISSION_SNIPPET);
      expect(text, name).not.toContain("ZYNAVA_FIXTURE");
    }
    for (const [name, text] of Object.entries(zyn)) expect(text, name).not.toMatch(/BIZNUVITA/i);
  });

  it("scores company fit once for the story", () => {
    const topics = ["One title.", "Two title.", "Three title."] as [string, string, string];
    const row = (id: string, brand: number, eligible = true) => ({
      id,
      curiosity: 5,
      audience: 4,
      engagement: 4,
      novelty: 4,
      value: 4,
      brand,
      curiosityNote: "n",
      audienceNote: "n",
      engagementNote: "n",
      noveltyNote: "n",
      valueNote: "n",
      brandNote: `brand note ${id}`,
      eligible,
      credibilityNote: "ok",
      assessment: `Assessment for ${id} only.`,
    });
    const split = scoreTopics(topics, JSON.stringify({ evaluations: [row("01", 5), row("02", 5), row("03", 2)], comparison: "c" }))!;
    expect(split.topics.map((t) => t.scores?.brand)).toEqual([2, 2, 2]);
    expect(split.topics.every((t) => !t.eligible)).toBe(true);
    expect(split.recommendedId).toBeNull();
    expect(split.topics[0]?.notes.brand).toBe("brand note 01");

    const titleError = scoreTopics(topics, JSON.stringify({ evaluations: [row("01", 5), row("02", 5, false), row("03", 5)], comparison: "c" }))!;
    expect(titleError.topics.map((t) => t.eligible)).toEqual([true, false, true]);
    expect(titleError.recommendedId).not.toBe("02");
  });

  it("routes approved research through one facts-only loader", () => {
    const callers: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          const text = readFileSync(full, "utf8");
          if (/(?<!function )approvedKnowledgeSectionD\(/.test(text)) callers.push(path.relative(process.cwd(), full).replace(/\\/g, "/"));
          expect(text, full).not.toMatch(/recentInspireDirections|recentExploreTopicSets|KNOWLEDGE_PREAMBLE|boundedKnowledgeText/);
        }
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(callers.sort()).toEqual(["src/lib/brands/business-knowledge/loader.ts"]);
  });
});
