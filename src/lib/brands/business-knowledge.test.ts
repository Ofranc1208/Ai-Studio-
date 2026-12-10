import { describe, expect, it } from "vitest";
import { DEFAULT_BRANDS, defaultProfile } from "@/lib/brands/brands";
import { personalizeResearchPrompt, loadResearchPromptTemplate } from "@/lib/brands/business-knowledge/prompt";
import { boundedKnowledgeText, extractSectionD, validateResearchMarkdown } from "@/lib/brands/business-knowledge/parse";
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge/loader";
import {
  approvePendingResearch,
  readApprovedResearch,
  readPendingResearch,
  readPreviousResearch,
  rejectPendingResearch,
  removeApprovedResearch,
  restorePreviousToPending,
  savePendingResearch,
} from "@/lib/brands/business-knowledge/store";
import { saveBrandProfile } from "@/lib/brands/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";

function fixtureReport(company: string, websiteHost: string): string {
  const pad = "Context padding for minimum length. ".repeat(20);
  return `# Research for ${company}
Official site: https://${websiteHost}
${pad}

## A. Core Business Profile
${company} offers educational products. [OFFICIAL]

## B. Audience and Market Intelligence
Adults seeking clarity. [INFERENCE]

## C. Creative and Content Intelligence
Explainers and myth-busting. [PROPOSED]

## D. AI-Ready Business Knowledge Summary

### D.1 Company and offering
${company} teaches buyers without hype.

### D.2 Audience segments and motivations
Curious learners want plain language.

### D.3 Customer journey and objections
They compare alternatives slowly.

### D.4 Brand voice and positioning
Warm, credible, never alarmist.

### D.5 Creative and educational opportunities
Short myth vs fact clips.

### D.6 Content pillars
Education, trust, practical tips.

### D.7 Editorial restrictions and verification rules
Never promise cures. Never invent statistics. Tag competitor claims as external only.

## E. Supporting Sources and Owner Confirmation Checklist
### Source register
1 — https://${websiteHost} — official

### Owner confirmation checklist
- Confirm CTA wording [PROPOSED]
`;
}

describe("business knowledge", () => {
  useTempLibrary();

  it("universal prompt anchors creative director pillars", async () => {
    const template = await loadResearchPromptTemplate();
    expect(template).toMatch(/creative director/i);
    expect(template).toContain("Education");
    expect(template).toContain("Entertainment");
    expect(template).toContain("Brand awareness");
    expect(template).toContain("Social and platform creative investigation");
    expect(template).toContain("## A. Core Business Profile");
    expect(template).toMatch(/downloadable UTF-8 Markdown/i);
    expect(template).toMatch(/\.md/);
    expect(template).toMatch(/usable URLs/i);
  });

  it("personalizes the universal prompt without an LLM", async () => {
    const template = await loadResearchPromptTemplate();
    const profile = {
      ...defaultProfile(DEFAULT_BRANDS[0]!),
      website: "https://zynava.com",
      ownerNotes: "Founder prefers calm tone.",
      geography: "US",
    };
    const text = personalizeResearchPrompt(template, profile);
    expect(text).toContain("Zynava");
    expect(text).toContain("https://zynava.com");
    expect(text).toContain("Founder prefers calm tone.");
    expect(text).not.toContain("{{COMPANY_NAME}}");
  });

  it("rejects wrong-company uploads and keeps brands isolated after approval", async () => {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    await saveBrandProfile("biznuvita", { website: "https://biznuvita.com", name: "Biznuvita" });

    const zReport = fixtureReport("Zynava", "zynava.com");
    const bReport = fixtureReport("Biznuvita", "biznuvita.com");

    await savePendingResearch("zynava", zReport);
    await approvePendingResearch("zynava", "Owner");

    const wrong = { ...defaultProfile(DEFAULT_BRANDS[0]!), website: "https://zynava.com" };
    const alien = fixtureReport("Biznuvita", "biznuvita.com");
    expect(() => validateResearchMarkdown(alien, wrong)).toThrow(/right file/i);

    const zBlock = await approvedKnowledgeBlock("zynava");
    const bBlock = await approvedKnowledgeBlock("biznuvita");
    expect(zBlock).toMatch(/Zynava/);
    expect(bBlock).toBeNull();

    await savePendingResearch("biznuvita", bReport);
    await approvePendingResearch("biznuvita", "Owner");
    expect((await approvedKnowledgeBlock("biznuvita"))).toMatch(/Biznuvita/);
    expect((await approvedKnowledgeBlock("zynava"))).not.toMatch(/Biznuvita/);
  });

  it("does not activate pending uploads and preserves previous on replace", async () => {
    await saveBrandProfile("smart-repayouts", { website: "https://smartrepayouts.com", name: "Smart Repayouts" });
    const v1 = fixtureReport("Smart Repayouts", "smartrepayouts.com");
    const v2 = v1.replace("myth vs fact", "comparison walkthroughs");
    await savePendingResearch("smart-repayouts", v1);
    await approvePendingResearch("smart-repayouts", "Owner");
    expect(await readApprovedResearch("smart-repayouts")).toContain("myth vs fact");

    await savePendingResearch("smart-repayouts", v2);
    expect(await approvedKnowledgeBlock("smart-repayouts")).toContain("myth vs fact");
    await approvePendingResearch("smart-repayouts", "Owner");
    expect(await readApprovedResearch("smart-repayouts")).toContain("comparison walkthroughs");

    await savePendingResearch("smart-repayouts", v1);
    await rejectPendingResearch("smart-repayouts");
    expect(await readApprovedResearch("smart-repayouts")).toContain("comparison walkthroughs");
  });

  it("keeps D.7 when bounding section D", () => {
    const d = extractSectionD(fixtureReport("Zynava", "zynava.com"));
    const long = `${d}\n${"extra detail. ".repeat(800)}`;
    const bounded = boundedKnowledgeText(long, 500);
    expect(bounded).toContain("Never promise cures");
    expect(bounded.length).toBeLessThanOrEqual(500);
  });

  it("prefers D.5 and D.6 alongside D.7 when section D is long", () => {
    const d1 = `### D.1 Company and offering\n${"filler context. ".repeat(400)}`;
    const d5 = `### D.5 Creative and educational opportunities\n${"CREATIVE_TERRITORY_ALPHA. ".repeat(120)}`;
    const d6 = `### D.6 Content pillars\n${"PILLAR_BETA. ".repeat(80)}`;
    const d7 = "### D.7 Editorial restrictions and verification rules\nNever promise cures.";
    const long = [d1, d5, d6, d7].join("\n\n");
    const bounded = boundedKnowledgeText(long, 4200);
    expect(bounded).toContain("CREATIVE_TERRITORY_ALPHA");
    expect(bounded).toContain("PILLAR_BETA");
    expect(bounded).toContain("Never promise cures");
    expect(bounded.length).toBeLessThanOrEqual(4200);
  });

  it("assembled knowledge block matches Luna handoff shape", async () => {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    const pad = "x ".repeat(300);
    const md = `# Zynava\n${pad}\n## A. Core Business Profile\nZynava.\n## B. Audience and Market Intelligence\nAdults.\n## C. Creative and Content Intelligence\nEducation.\n## D. AI-Ready Business Knowledge Summary\n### D.1 Company and offering\n${"identity. ".repeat(600)}\n### D.2 Audience segments and motivations\nShoppers.\n### D.3 Customer journey and objections\nResearch.\n### D.4 Brand voice and positioning\nCalm.\n### D.5 Creative and educational opportunities\n${"CREATIVE_HANDOFF. ".repeat(200)}\n### D.6 Content pillars\n${"PILLAR_HANDOFF. ".repeat(100)}\n### D.7 Editorial restrictions and verification rules\nNo fake prices.\n## E. Supporting Sources and Owner Confirmation Checklist\n### Source register\n1\n### Owner confirmation checklist\n- ok`;
    await savePendingResearch("zynava", md);
    await approvePendingResearch("zynava", "Owner");
    const block = await approvedKnowledgeBlock("zynava");
    expect(block).toMatch(/SUPPLEMENTAL BUSINESS KNOWLEDGE/);
    expect(block).toContain("No fake prices");
    expect(block).toContain("CREATIVE_HANDOFF");
    expect(block).toContain("PILLAR_HANDOFF");
    expect(block!.length).toBeLessThanOrEqual(17_000);
  });

  it("default budget keeps identity, audience, creative territories, pillars, and restrictions", () => {
    const section = [
      "### D.1 Company and offering\nFree comparison site. COMPANY_IDENTITY.",
      "### D.2 Audience segments and motivations\nCurious adults who are not always shopping. AUDIENCE_PSYCHOLOGY.",
      "### D.5 Creative and educational opportunities\nEducation, entertainment, and brand awareness. CREATIVE_TERRITORIES.",
      "### D.6 Content pillars\nScience of everyday things. CONTENT_PILLARS.",
      "### D.7 Editorial restrictions and verification rules\nNo medical claims. MANDATORY_RESTRICTIONS.",
    ].join("\n\n");
    const bounded = boundedKnowledgeText(section);
    for (const marker of ["COMPANY_IDENTITY", "AUDIENCE_PSYCHOLOGY", "CREATIVE_TERRITORIES", "CONTENT_PILLARS", "MANDATORY_RESTRICTIONS"]) {
      expect(bounded).toContain(marker);
    }
  });

  it("bounded handoff keeps creative pillars, audience, territories, and restrictions for Luna", async () => {
    const { loadTopicBrief } = await import("@/lib/projects/start/discover-files/brief");
    const { brandTopicRulesText } = await import("@/lib/brands/brands");
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    const pad = "x ".repeat(300);
    const md = `# Zynava\n${pad}
## A. Core Business Profile
Zynava compares supplement offers. [OFFICIAL]

## B. Audience and Market Intelligence
Practical US supplement shoppers. [INFERENCE]

## C. Creative and Content Intelligence
Education, entertainment, and brand angles. [PROPOSED]

## D. AI-Ready Business Knowledge Summary
### D.1 Company and offering
Free comparison site; does not sell products.

### D.2 Audience segments and motivations
Busy label readers who hate hype.

### D.3 Customer journey and objections
They compare before buying; fear misleading claims.

### D.4 Brand voice and positioning
Calm smart-friend tone.

### D.5 Creative and educational opportunities
Education: myth-busting ingredient facts. Entertainment: kitchen-counter guessing games. Brand awareness: helpful-friend series without hard sell. Diverse territories beyond price math: sleep hygiene, outdoor recovery habits, label scavenger hunts.

### D.6 Content pillars
Pillar A education lab; Pillar B playful challenges; Pillar C trust-building explainers.

### D.7 Editorial restrictions and verification rules
No medical claims. No fake prices. No implied Zynava sells products.

## E. Supporting Sources and Owner Confirmation Checklist
### Source register
1 — https://zynava.com/ — official

### Owner confirmation checklist
- Confirm tone [PROPOSED]
`;
    await savePendingResearch("zynava", md);
    await approvePendingResearch("zynava", "Owner");
    const block = await approvedKnowledgeBlock("zynava");
    expect(block).toContain("Education:");
    expect(block).toContain("Entertainment:");
    expect(block).toContain("Brand awareness:");
    expect(block).toContain("Diverse territories");
    expect(block).toContain("Pillar");
    expect(block).toContain("label readers");
    expect(block).toContain("No medical claims");

    const profile = defaultProfile(DEFAULT_BRANDS[0]!);
    const identity = brandTopicRulesText(profile);
    const brief = await loadTopicBrief("zynava", identity);
    expect(brief).toContain("APPROVED BUSINESS KNOWLEDGE");
    expect(brief).toContain("Education:");
    expect(brief).toContain("Pillar");
    expect(brief).toContain("No medical claims");

    const { assembleEvalBrief } = await import("@/lib/projects/start/evaluate-files/brief");
    const evalBrief = await assembleEvalBrief({
      idea: "Vitamin D labels.",
      brandName: "Zynava",
      brandId: "zynava",
      brandIdentityText: identity,
      topics: ["Topic one about supplements.", "Topic two about sleep habits.", "Topic three about labels."],
    });
    expect(evalBrief.user).toContain("APPROVED BUSINESS KNOWLEDGE");
    expect(evalBrief.user).toContain("Entertainment:");
    expect(evalBrief.user).toContain("Diverse territories");
    expect(evalBrief.user).toContain("No fake prices");
  });

  it("keeps approved status when a replacement upload is pending", async () => {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    const v1 = fixtureReport("Zynava", "zynava.com");
    const v2 = v1.replace("myth vs fact", "new territory");
    await savePendingResearch("zynava", v1);
    const approvedProfile = await approvePendingResearch("zynava", "Owner");
    expect(approvedProfile.businessResearch?.status).toBe("approved");

    const pendingProfile = await savePendingResearch("zynava", v2);
    expect(pendingProfile.businessResearch?.status).toBe("approved");
    expect(pendingProfile.businessResearch?.approvedAt).toBeTruthy();
    expect(await approvedKnowledgeBlock("zynava")).toContain("myth vs fact");
  });

  it("archives approved to previous on removal and supports restore to pending", async () => {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    const report = fixtureReport("Zynava", "zynava.com");
    await savePendingResearch("zynava", report);
    await approvePendingResearch("zynava", "Owner");

    await removeApprovedResearch("zynava");
    expect(await readApprovedResearch("zynava")).toBeNull();
    expect(await approvedKnowledgeBlock("zynava")).toBeNull();
    expect(await readPreviousResearch("zynava")).toContain("myth vs fact");

    await restorePreviousToPending("zynava");
    expect(await readPreviousResearch("zynava")).toContain("myth vs fact");
    const reApproved = await approvePendingResearch("zynava", "Owner");
    expect(reApproved.businessResearch?.status).toBe("approved");
    expect(await readApprovedResearch("zynava")).toContain("myth vs fact");
  });

  it("refuses restore into pending without confirmation when pending exists", async () => {
    await saveBrandProfile("zynava", { website: "https://zynava.com", name: "Zynava" });
    const report = fixtureReport("Zynava", "zynava.com");
    await savePendingResearch("zynava", report);
    await approvePendingResearch("zynava", "Owner");
    await removeApprovedResearch("zynava");
    await savePendingResearch("zynava", report.replace("myth vs fact", "blocking pending"));
    await expect(restorePreviousToPending("zynava", false)).rejects.toThrow(/already pending/i);
    await restorePreviousToPending("zynava", true);
    expect((await readPendingResearch("zynava"))).toContain("myth vs fact");
  });
});