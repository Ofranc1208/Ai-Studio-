import { describe, expect, it } from "vitest";
import { generateDirector, scoreSystem, writerSystemPrompt } from "./llm";
import { parseDirector } from "./parse";
import { directorContext, healthRulesApply, mdSection, PROFILE_IDS, resolveProfile } from "./profiles";

const MD = "# T\n\n## PROFILE a\nalpha\n\n## PROFILE b\nbeta\n\n## 0. HARD RULES [M]\nrule\n";

/** The three benchmark briefs: one per brand family. */
const BRIEFS = {
  zynava: { subject: "Why your multivitamin may not fix morning tiredness", brandId: "zynava" },
  biznuvita: { subject: "A small bakery owner gets her bookkeeping sorted", brandId: "biznuvita" },
  cinematic: { subject: "An old lighthouse keeper's last night before the light is automated", brandId: "the-last-guardian" },
};

/** Minimal valid blocks with a 6 s talking clip split into two 3 s cuts by the EDIT (voice continuous). */
const BLOCKS = `BEGIN STUDIO BLOCKS

PROJECT
ID: profile-test
TITLE: Profile test
DURATION: 6
MAX CUT: 3

LINE L1
SPEAKER: cast-hannah
NARRATION: Six months, one multivitamin, every single morning.

SHOT 1: talk
TECHNIQUE: talking
DURATION: 6
LINES: L1
CHARACTER: cast-hannah
MOTION PROMPT
She leans on the counter and says the line to the lens.

SHOT 2: pill
TECHNIQUE: still-motion
DURATION: 3
IMAGE PROMPT
A white oblong tablet on a wooden counter beside a cream mug.

EDIT
talk 0-3
pill 0-3

END STUDIO BLOCKS`;

describe("production profiles", () => {
  it("picks the owner's profile, then the brand default, then ugc-ad", () => {
    expect(resolveProfile({ profile: "story-ad", brandId: "zynava" })).toBe("story-ad");
    expect(resolveProfile({ profile: "nonsense", brandId: "zynava" })).toBe("educational");
    expect(resolveProfile({ brandId: "biznuvita" })).toBe("business-commercial");
    expect(resolveProfile({ brandId: "the-last-guardian" })).toBe("cinematic-short");
    expect(resolveProfile({ brandId: "someone-new" })).toBe("ugc-ad");
    expect(resolveProfile({})).toBe("ugc-ad");
  });

  it("applies the health rules from the subject, not from a brand id", () => {
    expect(healthRulesApply("zynava")).toBe(false);
    expect(healthRulesApply("biznuvita", "A small bakery owner gets her bookkeeping sorted")).toBe(false);
    expect(healthRulesApply(null, "Does magnesium help sleep?")).toBe(true);
    expect(healthRulesApply("the-last-guardian", "A lighthouse at night")).toBe(false);
  });

  it("reads sections by exact heading or by prefix", () => {
    expect(mdSection(MD, "PROFILE a")).toBe("alpha");
    expect(mdSection(MD, "PROFILE c")).toBeNull();
    expect(mdSection(MD, "0.", true)).toBe("rule");
  });

  it("has a PROFILE section in PROFILES.md for every profile id", async () => {
    for (const id of PROFILE_IDS) {
      const c = await directorContext({ profile: id });
      expect(c.text, id).toMatch(/Purpose:/);
    }
  });

  it("gives each brief only its own profile and brand rules (no leakage)", async () => {
    const z = await directorContext({ brandId: BRIEFS.zynava.brandId, topic: BRIEFS.zynava.subject });
    const b = await directorContext({ brandId: BRIEFS.biznuvita.brandId, topic: BRIEFS.biznuvita.subject });
    const c = await directorContext({ brandId: BRIEFS.cinematic.brandId, topic: BRIEFS.cinematic.subject });
    expect([z.profile, z.maxCutS, z.health]).toEqual(["educational", 3, true]);
    expect([b.profile, b.maxCutS, b.health]).toEqual(["business-commercial", 3, false]);
    expect([c.profile, c.maxCutS, c.health]).toEqual(["cinematic-short", 6, false]);
    expect(z.text).toContain("find the best price at Zynava");
    for (const other of [b, c]) {
      expect(other.text).not.toMatch(/Zynava/i);
      expect(other.text).not.toContain("PROFILE: educational");
    }
    expect(c.text).not.toMatch(/medical advice|claim ledger/i);
  });

  it("sends the universal pack plus the right profile to the writer and a brand-neutral scorer", async () => {
    for (const [name, brief] of Object.entries(BRIEFS)) {
      const systems: string[] = [];
      const replies = [BLOCKS, '{"total":95,"criticalFailures":[],"fixes":[]}'];
      const d = await generateDirector({ ...brief, facts: "" }, async (s) => {
        systems.push(s);
        return replies.shift()!;
      });
      const [writer, scorer] = systems;
      expect(writer, name).toContain("You are the STUDIO DIRECTOR");
      expect(writer, name).toContain("HARD RULES");
      expect(writer, name).toContain("SHORT-FORM STANDARD");
      expect(writer, name).toContain("Scene card before shots");
      expect(writer, name).toContain(`PRODUCTION PROFILE: ${d.profile}`);
      expect(scorer, name).toMatch(/RED-TEAM reviewer/);
      if (name === "zynava") {
        expect(scorer).toContain("find the best price at Zynava");
      } else {
        expect(writer, name).not.toMatch(/zynava/i);
        expect(scorer, name).not.toMatch(/zynava/i);
      }
      expect(d.errors, name).toEqual([]);
    }
  });

  it("scores against the profile's MAX CUT", () => {
    expect(scoreSystem({ profile: "cinematic-short", maxCutS: 6, brandRules: "" })).toContain("EDIT cut over 6 s");
    expect(scoreSystem({ profile: "educational", maxCutS: 3, brandRules: "" })).toContain("EDIT cut over 3 s");
  });

  it("parses a talking clip longer than MAX CUT when the EDIT splits it, and warns when a cut is too long", () => {
    const ok = parseDirector(BLOCKS);
    expect(ok.errors).toEqual([]);
    expect(ok.warnings.join("\n")).not.toMatch(/presenter on screen|pacing limit/);
    const long = parseDirector(BLOCKS.replace("talk 0-3\npill 0-3", "talk 0-6"));
    expect(long.warnings.join("\n")).toMatch(/presenter on screen 6s; keep each on-screen stretch under 3 s/);
    const cinematic = parseDirector(BLOCKS.replace("MAX CUT: 3", "MAX CUT: 6").replace("talk 0-3\npill 0-3", "talk 0-6"));
    expect(cinematic.warnings.join("\n")).not.toMatch(/presenter on screen|pacing limit/);
  });

  it("the manual prompt is the API writer prompt (same pack and profile)", async () => {
    const api = await writerSystemPrompt({ brandId: "biznuvita" });
    expect(api).toContain("PRODUCTION PROFILE: business-commercial");
    expect(api).not.toMatch(/zynava/i);
  });
});
