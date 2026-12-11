import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brandTopicRulesText, defaultProfile, DEFAULT_BRANDS } from "@/lib/brands/brands";
import { approvePendingResearch, savePendingResearch } from "@/lib/brands/business-knowledge/store";
import { brandTopicEditorialPath } from "@/lib/brands/topic-editorial";
import { saveBrandProfile } from "@/lib/brands/store";
import { appendCreativeTrace } from "@/lib/projects/start/trace";
import { inspireUserMessage, loadInspireBrief } from "@/lib/projects/start/inspire-files/brief";
import { loadTopicBrief } from "@/lib/projects/start/discover-files/brief";
import { assembleEvalBrief, loadEvalProtocol } from "@/lib/projects/start/evaluate-files/brief";
import { pickRecommendation } from "@/lib/projects/start/evaluate-files/scoring";
import { scoreTopics } from "@/lib/projects/start/evaluate";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { pendingPath } from "@/lib/brands/business-knowledge/paths";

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

  it("loads Sol rubric with supplement-mention rule and enforces brand floor", async () => {
    const protocol = await loadEvalProtocol();
    expect(protocol).toMatch(/supplement mention is not required/i);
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
});