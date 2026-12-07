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

  it("shot context: only the set the shot names, camera guide from the camera fields, the actor's identity, no brand look", () => {
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "talking", imagePrompt: "Maya at the cafe counter, front view", camera: { size: "medium", angle: "front" }, refs: { characterId: "maya" }, lock: { setId: "cafe" } });
    expect(locationForShot(ctx, shot)!.profile.id).toBe("cafe");
    const c = shotContext(ctx, shot);
    expect(c).toContain("Setting: Cafe");
    expect(c).toContain("Camera: talking head");
    expect(c).toContain("Person: woman, 30s");
    // D8: the brand's mood and colours never ride on a shot prompt (a night scene was pulled toward the brand palette)
    expect(c).not.toContain("Brand look");
    expect(enginePrompts(ctx, { ...shot, imagePrompt: "Maya holds a supplement bottle at the cafe" }).image).not.toContain("Brand look");
  });

  it("no set or plate angle is guessed from the prose (keyword scene and angle guessing removed)", () => {
    const named = ShotSchema.parse({ id: "s2", order: 2, durationS: 2, technique: "talking", imagePrompt: "Maya at the cafe counter, front view", refs: { characterId: "maya" } });
    // the prompt names the cafe, but the shot has no SET: no set is assumed, and the main set is not forced on a cast shot
    expect(locationForShot(ctx, named)).toBeNull();
    expect(shotContext(ctx, named)).not.toContain("Setting:");
    // "front view" in the prompt does not pick the plate angle; only the camera fields do
    expect(shotContext(ctx, { ...named, lock: { ...named.lock, setId: "cafe" } })).not.toContain("Camera: talking head");
  });

  it("still context drops haze and cups from the automatic set text only", async () => {
    const { stillContext } = await import("./context");
    const c = stillContext("Midground: a table, a small plant and a ceramic cup. Lighting: warm key. A faint studio haze. Brand look (Zynava): calm.");
    expect(c).toBe("Midground: a table, a small plant. Lighting: warm key. Brand look: calm.");
  });

  it("D9: product words are never rewritten or extended by keyword", () => {
    const shot = ShotSchema.parse({ id: "p", order: 1, durationS: 2, technique: "still-motion", imagePrompt: "She holds two plain bottles." });
    const c = { ...ctx, topic: "cheap magnesium" };
    const img = enginePrompts(c, shot).image;
    expect(img).toBe("She holds two plain bottles.");
    expect(enginePrompts(c, { ...shot, imagePrompt: "Three tablets beside a jar." }).image).not.toMatch(/real, recognisable product|clean real packaging|MAGNESIUM/);
    expect(enginePrompts(c, { ...shot, imagePrompt: "A phone beside a bottle." }).image).not.toMatch(/plain dark glass/);
    expect(enginePrompts(c, { ...shot, imagePrompt: "A blender on the counter." }).image).not.toMatch(/no extra dials|tidy table/);
  });

  it("talking motion keeps the Director's camera words and the speaker in frame, with no gendered text; text bans only in the negative", async () => {
    const { talkingFrame } = await import("./context");
    expect(talkingFrame("Hannah nods. The camera slowly pushes in.")).toBe("Hannah nods. The camera slowly pushes in. The speaker's head and shoulders stay fully in frame the whole time.");
    const shot = ShotSchema.parse({ id: "t", order: 1, durationS: 2, technique: "talking", imagePrompt: "x", motionPrompt: "Maya talks. The camera pushes in.", refs: { characterId: "maya" } });
    const e = enginePrompts(ctx, shot);
    expect(e.motion).not.toMatch(/subtitle|caption/i);
    expect(e.motion).toMatch(/pushes in/);
    expect(e.motion).not.toMatch(/\b(her|she|his|he)\b/i);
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
    // the clothing-text rule is a still-model capability rule, not for motion
    expect(e.image).toContain("No printed text, letters or logos on clothing.");
    expect(e.motion).not.toContain("clothing");
  });

  it("locked props reach the prompt as written", () => {
    const pill = { id: "pill", name: "Multivitamin pill", note: "white oblong tablet, about a fifth of the height of a coffee mug", sheetFile: "refs/pill.png" };
    const lockProject = { cast: [{ actorId: "maya", voiceId: null, role: "lead" }], shots: [], locations: [], continuity: { wardrobe: "", props: [pill], castSheets: {} } } as unknown as NonNullable<ProductionContext["lockProject"]>;
    const shot = ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "broll-i2v", imagePrompt: "She holds the tablet.", refs: { characterId: "maya" }, lock: { props: ["pill"] } });
    const e = enginePrompts({ ...ctx, lockProject }, shot);
    expect(e.image).toContain("about a fifth of the height of a coffee mug");
    expect(e.image).toContain("the Multivitamin pill's shape and colour");
    expect(e.image).toContain("Image 3 shows the exact Multivitamin pill");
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

describe("negative terms", () => {
  it("each term once, in order, first spelling kept", async () => {
    const { negativeTerms } = await import("./context");
    expect(negativeTerms(["blurry, Logos", "text", "logos, captions", ""])).toBe("blurry, Logos, text, captions");
  });
});
