import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import { DEFAULT_PROFILES } from "@/lib/brands/brands";
import type { Location } from "@/lib/locations/store";
import { LocationProfileSchema } from "@/lib/locations/schema";
import { actorNotes, writerContext, type ProductionContext } from "./context";

const actor = {
  id: "maya",
  displayName: "Maya",
  angles: { front: { versions: [], current: 1, approval: { status: "approved", by: "o", at: "t" } }, profile: { versions: [], current: 1, approval: { status: "pending_review", by: null, at: null } } },
  identity: { apparentAge: "30s", promptIdentity: "woman, 30s, curly hair", baseWardrobe: "denim shirt" },
  casting: { direction: "medium framing, hands on table", avoid: "fast cuts on her face", bestSettings: ["home-office"] },
  packs: { expression: { "gentle-smile": { versions: [], current: 1, approval: { status: "approved", by: "o", at: "t", authority: "owner" } } }, performance: { talking: { versions: [], current: 1, approval: { status: "approved", by: "Studio auto-check", at: "t", authority: "automated" } } }, interaction: {} },
  limitations: [{ ref: "angle:back", kind: "defect", note: "hair length differs", avoidUse: true }],
  sample: null,
} as unknown as Actor;

const loc = (id: string, name: string): Location => ({
  profile: LocationProfileSchema.parse({ id, displayName: name, category: "Work", mood: "calm", layoutNote: "Desk left, window right.", lighting: "Soft window light.", palette: "warm wood", whyItWorks: "Feels real.", angleGuide: { front: "talking head", wide: "establish", low: "never used" }, watchOut: "Keep the monitor blank." }),
  plates: [{ angle: "front", file: `${id}_front_v1.png`, version: 1, status: "approved" }, { angle: "master_wide", file: `${id}_master_wide_v1.png`, version: 1, status: "approved" }],
  superseded: false,
});

const ctx: ProductionContext = { brand: DEFAULT_PROFILES.zynava!, actors: [actor], locations: [loc("home-office", "Home office"), loc("cafe", "Cafe")] };

describe("production context", () => {
  it("actor notes carry identity, direction, cautions, limitations, settings and only owner- or delegate-approved references", () => {
    const n = actorNotes(actor, "host");
    for (const s of ["curly hair", "denim shirt", "hands on table", "fast cuts", "home-office", "Master portrait, Front", "hair length differs", "playing: host", "No approved video"]) expect(n).toContain(s);
    expect(n).toContain("Gentle smile");
    expect(n).not.toContain("Profile");
    expect(n).not.toMatch(/Talking/);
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
});

describe("writer context: story scenes", () => {
  const lock = { cast: [], shots: [], locations: [], continuity: { wardrobe: "", wardrobes: [], props: [], castSheets: {} } };
  it("lists the plan's scenes with their masters, and explains LINK and start/end states", () => {
    const t = writerContext({ ...ctx, lockProject: { ...lock, storyScenes: [{ id: "lot", order: 1, title: "Parking lot", purpose: "", locationId: null, setting: "", timeOfDay: "", lighting: "", environment: "", cast: [], props: [], blocking: "", masterShotId: "s01" }] } });
    expect(t).toContain("Story scenes in the plan (a shot names one with STORY SCENE: <id>): lot = Parking lot (master s01).");
    expect(t).toMatch(/LINK .* START STATE and END STATE/);
  });
  it("without scenes it says when to write STORY SCENE blocks", () => {
    expect(writerContext({ ...ctx, lockProject: { ...lock, storyScenes: [] } })).toMatch(/write a STORY SCENE block for each/);
  });
});
