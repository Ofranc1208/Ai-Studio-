import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import { DEFAULT_PROFILES } from "@/lib/brands/brands";
import type { Location } from "@/lib/locations/store";
import { LocationProfileSchema } from "@/lib/locations/schema";
import { actorNotes, enginePrompts, locationForShot, shotContext, withShotContext, writerContext, type ProductionContext } from "./context";
import { ShotSchema } from "./schema";

const actor = {
  id: "maya",
  displayName: "Maya",
  angles: { front: { versions: [], current: 1, approval: { status: "approved", by: "o", at: "t" } }, profile: { versions: [], current: 1, approval: { status: "pending_review", by: null, at: null } } },
  casting: { vibe: "warm, steady", promptIdentity: "woman, 30s, curly hair, denim shirt", howToUse: "medium framing, hands on table", avoid: "fast cuts on her face", bestSettings: ["home-office"], voice: { provider: "Google Gemini TTS", voice: "Aoede", style: "warm", note: "" } },
} as unknown as Actor;

const loc = (id: string, name: string): Location => ({
  profile: LocationProfileSchema.parse({ id, displayName: name, category: "Work", mood: "calm", layoutNote: "Desk left, window right.", lighting: "Soft window light.", palette: "warm wood", whyItWorks: "Feels real.", angleGuide: { front: "talking head", wide: "establish", low: "never used" }, watchOut: "Keep the monitor blank." }),
  plates: [{ angle: "front", file: `${id}_front_v1.png`, version: 1, status: "approved" }, { angle: "master_wide", file: `${id}_master_wide_v1.png`, version: 1, status: "approved" }],
  superseded: false,
});

const ctx: ProductionContext = { brand: DEFAULT_PROFILES.zynava!, actors: [actor], locations: [loc("home-office", "Home office"), loc("cafe", "Cafe")] };

describe("production context", () => {
  it("actor notes carry identity, how to use, avoid, settings, approved angles and voice", () => {
    const n = actorNotes(actor, "host");
    for (const s of ["curly hair", "hands on table", "fast cuts", "home-office", "Master portrait, Front", "Aoede", "role: host"]) expect(n).toContain(s);
    expect(n).not.toContain("Profile");
  });

  it("writer context has brand rules, cast and location briefs (only approved angles in the guide)", () => {
    const t = writerContext(ctx);
    expect(t).toContain("Find the best price at Zynava");
    expect(t).toContain("ACTOR: Maya");
    expect(t).toContain("LOCATION: Home office");
    expect(t).toContain("Why it works: Feels real.");
    expect(t).toContain("Front, straight on = talking head");
    expect(t).not.toContain("never used");
    expect(t).toContain("Watch out: Keep the monitor blank.");
    expect(t).toMatch(/3 seconds/);
  });

  it("shot context: the named set or the main set, the actor's identity, the brand look", () => {
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "talking", imagePrompt: "Maya at the cafe counter, front view", refs: { characterId: "maya" } });
    expect(locationForShot(ctx, shot)!.profile.id).toBe("cafe");
    const c = shotContext(ctx, shot);
    expect(c).toContain("Setting: Cafe");
    expect(c).toContain("Camera: talking head");
    expect(c).toContain("Person: woman, 30s");
    // brand mood and colours only where packaging is on screen, and never as hex codes
    expect(c).not.toContain("Brand look");
    const pack = shotContext(ctx, { ...shot, imagePrompt: "Maya holds a supplement bottle at the cafe" });
    expect(pack).toContain("Brand look (Zynava)");
    expect(pack).not.toMatch(/#[0-9a-f]{6}/i);
    const other = ShotSchema.parse({ id: "s2", order: 2, durationS: 2, technique: "still-motion", imagePrompt: "Hands typing" });
    // a product shot that names no set stages its own scene
    expect(shotContext(ctx, other)).not.toContain("Setting:");
    expect(shotContext(ctx, { ...other, imagePrompt: "Hands typing in the home office" })).toContain("Setting: Home office");
  });

  it("still context drops brand names, haze and cups; products get their real category", async () => {
    const { stillContext, productLine } = await import("./context");
    const c = stillContext("Midground: a table, a small plant and a ceramic cup. Lighting: warm key. A faint studio haze. Brand look (Zynava): calm.");
    expect(c).toBe("Midground: a table, a small plant. Lighting: warm key. Brand look: calm.");
    expect(productLine({ ...ctx, topic: "Cheap magnesium" }, { imagePrompt: "Two plain bottles on oak" })).toMatch(/cheap magnesium, in clean real packaging/);
    expect(productLine({ ...ctx, topic: "Cheap magnesium" }, { imagePrompt: "An empty table" })).toBe("");
  });

  it("product stills mention screens only when the shot names one", async () => {
    const shot = ShotSchema.parse({ id: "p", order: 1, durationS: 2, technique: "still-motion", imagePrompt: "A bottle on marble." });
    expect(enginePrompts(ctx, shot).image).not.toMatch(/laptop/i);
    expect(enginePrompts(ctx, { ...shot, imagePrompt: "A phone beside a bottle." }).image).toMatch(/plain dark glass/);
    // A pill called a "tablet" is not a screen: adding the rule there put a phone in the actor's hand.
    expect(enginePrompts(ctx, { ...shot, imagePrompt: "She holds one oval tablet beside her mug." }).image).not.toMatch(/plain dark glass/);
    expect(enginePrompts(ctx, { ...shot, imagePrompt: "An iPad on the table." }).image).toMatch(/plain dark glass/);
  });

  it("names supplement bottles for a supplement topic", async () => {
    const { nameProducts } = await import("./context");
    expect(nameProducts("She holds two plain bottles.", { brand: null, topic: "cheap magnesium" })).toBe("She holds two amber glass supplement bottles with black screw caps and a clean cream label printed with the single word MAGNESIUM in bold black capital letters and nothing else printed on it.");
    expect(nameProducts("A bottle.", { brand: null, topic: "supplement prices" })).toBe("An amber glass supplement bottle with a black screw cap and a clean plain cream label.");
    expect(nameProducts("A plain bottle.", { brand: null, topic: "air fryers" })).toBe("A plain bottle.");
    expect(nameProducts("A plain supplement bottle.", { brand: null, topic: "magnesium" })).toBe("A plain supplement bottle.");
  });

  it("talking motion: no camera moves, steady frame, text bans only in the negative", async () => {
    const { steadyTalking } = await import("./context");
    expect(steadyTalking("Hannah nods. The camera slowly pushes in; the studio is quiet. Keep her identity.")).toBe("Hannah nods. Keep her identity. Steady locked-off camera; her head and shoulders stay fully in frame the whole time.");
    const shot = ShotSchema.parse({ id: "t", order: 1, durationS: 2, technique: "talking", imagePrompt: "x", motionPrompt: "Maya talks. The camera pushes in.", refs: { characterId: "maya" } });
    const e = enginePrompts(ctx, shot);
    expect(e.motion).not.toMatch(/subtitle|caption/i);
    expect(e.motion).not.toMatch(/pushes in/);
    expect(e.negative).toMatch(/subtitles/);
  });

  it("engine prompts add the context once and keep the shot text first", () => {
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "broll-i2v", imagePrompt: "A desk", motionPrompt: "slow push", refs: { characterId: "maya" } });
    const e = enginePrompts(ctx, shot);
    expect(e.image.startsWith("A desk\n\n")).toBe(true);
    expect(e.image).not.toContain("[Context]");
    // The casting note (which ads to cast this actor in) never reaches the engine prompts.
    expect(e.motion).not.toContain("fast cuts");
    expect(e.image).not.toContain("fast cuts");
    expect(withShotContext(e.image, e.image.split("\n\n")[1]!)).toBe(e.image);
    expect(withShotContext("old\n[Context] x", "more")).toBe("old\n[Context] x");
    expect(enginePrompts({ brand: null, actors: [], locations: [] }, shot).image).toBe("A desk");
    // the clothing-text rule is for stills only
    expect(e.motion).not.toContain("Wardrobe");
  });

  it("locked props reach the prompt as written; a pill is not packaging; gadget rules only for devices", () => {
    const pill = { id: "pill", name: "Multivitamin pill", note: "white oblong tablet, about a fifth of the height of a coffee mug", sheetFile: "refs/pill.png" };
    const lockProject = { cast: [{ actorId: "maya", voiceId: null, role: "lead" }], shots: [], locations: [], continuity: { actorLock: true, wardrobe: "", props: [pill], castSheets: {} } } as unknown as NonNullable<ProductionContext["lockProject"]>;
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "broll-i2v", imagePrompt: "She holds the tablet.", refs: { characterId: "maya" }, lock: { props: ["pill"] } });
    const e = enginePrompts({ ...ctx, lockProject }, shot);
    expect(e.image).toContain("about a fifth of the height of a coffee mug");
    expect(e.image).toContain("the Multivitamin pill: shape, size and colour");
    expect(e.image).not.toContain("cap and plain label");
    expect(e.image).toContain("Image 3 is a photo of the exact Multivitamin pill");
    const macro = ShotSchema.parse({ id: "s2", order: 2, durationS: 2, technique: "broll-i2v", imagePrompt: "A tablet beside a mug of coffee." });
    expect(enginePrompts(ctx, macro).image).not.toMatch(/buttons|tidy table/);
    expect(enginePrompts(ctx, { ...macro, imagePrompt: "A blender on the counter." }).image).toMatch(/no extra dials/);
  });
});

describe("engine prompt safety", () => {
  it("strips caption/text/dialogue asks from motion prompts and bans text", async () => {
    const { stripTextAsks, NO_TEXT } = await import("./context");
    const m = "Diego speaks to camera. Matching his mouth to the words in LINE L1. Add the exact text as an editorial overlay. The camera pushes in.";
    expect(stripTextAsks(m)).toBe("Diego speaks to camera. The camera pushes in.");
    expect(stripTextAsks("Her mouth moves only while speaking: \u201cIs it cheap? Not really.\u201d Keep her identity.")).toBe("Her mouth moves only while speaking. Keep her identity.");
    expect(NO_TEXT).toMatch(/no subtitles/);
  });
});
