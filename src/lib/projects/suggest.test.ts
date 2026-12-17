import { describe, expect, it, vi } from "vitest";
import * as llm from "@/lib/director/llm";
import { ask } from "./suggest/ask";
import { LocationProfileSchema } from "@/lib/locations/schema";
import type { Location } from "@/lib/locations/store";
import { writeActor } from "@/lib/actors/store";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { parsePicks, rankByMatch, suggestCast, suggestLocations, suggestOutfits, suggestProps } from "./suggest";
import type { Outfit } from "@/lib/wardrobe/schema";
import { createProject, readProject } from "./store";

const fmt = { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 4 };

function place(id: string, status: string): Location {
  return { profile: LocationProfileSchema.parse({ id, displayName: id.replace(/-/g, " ") }), plates: [{ angle: "master_wide", file: "a.png", version: 1, status }], superseded: false };
}

function outfit(id: string, cut: Outfit["cut"], category: Outfit["category"], extra: Partial<Outfit> = {}): Outfit {
  return { schema: "studio.outfit.v1", id, category, cut, name: id, description: id, fit: "easy", limitation: "", hold: "", formality: category, season: "all", occasions: [], activities: [], environments: [], roles: [], pieces: [], colors: [], materials: [], footwear: "", accessories: [], characterStyles: [], file: null, sha256: null, version: 1, approval: { status: "pending_review", by: null, at: null }, ...extra };
}

describe("top-3 suggestions", () => {
  useTempLibrary();

  it("does not call the live actors model when chat is null", async () => {
    const spy = vi.spyOn(llm, "directorLlm").mockImplementation(() => {
      throw new Error("live model");
    });
    const result = await ask({ studio: "suggest" }, "system", "user", new Set(["a"]), null, () => [{ id: "a", why: "word match" }]);
    expect(result).toMatchObject({ source: "match", fallback: "model-off" });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("keeps only known ids, at most 3, no duplicates", () => {
    const known = new Set(["a", "b", "c", "d"]);
    expect(parsePicks('{"picks":[{"id":"a","why":"x"},{"id":"zzz"},{"id":"a"},{"id":"b"},{"id":"c"},{"id":"d"}]}', known).map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(parsePicks("nonsense", known)).toEqual([]);
  });

  it("word match ranks the closest items first", () => {
    const r = rankByMatch([{ id: "gym", t: "fitness gym workout" }, { id: "kitchen", t: "cooking kitchen" }], (x) => x.id, (x) => x.t, "a quick gym workout", null);
    expect(r[0]!.id).toBe("gym");
  });

  it("suggestCast asks Luna with brand rules and offers only approved actors", async () => {
    const ann = await seedActor("ann", { approve: true });
    const bob = await seedActor("bob", { approve: true });
    await writeActor({ ...ann, casting: { ...ann.casting, goodFor: "price check on a blender" } });
    await writeActor({ ...bob, casting: { ...bob.casting, goodFor: "price check on a blender" } });
    await seedActor("raw");
    await createProject({ id: "p1", displayName: "P1", brandId: "zynava", format: { durationS: 10, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, brief: { topic: "price check on a blender" } });
    let seen = "";
    const r = await suggestCast(await readProject("p1"), async (_s, u) => { seen = u; return '{"picks":[{"id":"raw","why":"no"},{"id":"bob","why":"fits"},{"id":"ann","why":"ok"}]}'; });
    expect(r.source).toBe("luna");
    expect(r.picks.map((p) => p.id)).toEqual(["bob", "ann"]);
    expect(seen).toContain("Find the best price at Zynava");
    expect(seen).not.toContain("raw:");
    const off = await suggestCast(await readProject("p1"), async () => { throw new Error("down"); });
    expect(off.source).toBe("match");
    expect(off.fallback).toBe("provider-error");
    expect(off.picks.map((pick) => pick.id)).toEqual(["ann", "bob"]);
  });

  it("can shortlist an outfit before any project has chosen it", async () => {
    const outfits = [
      { schema: "studio.outfit.v1", id: "formal", category: "formal", cut: "masculine", name: "Dinner suit", description: "A black dinner suit for a ceremony.", fit: "tailored", limitation: "Not for a workout.", hold: "", formality: "formal", season: "all", occasions: ["dinner"], activities: ["standing"], environments: ["dining room"], roles: ["a guest"], pieces: [], colors: [], materials: [], footwear: "black shoes", accessories: [], characterStyles: [], file: null, sha256: null, version: 1, approval: { status: "pending_review", by: null, at: null } },
      { schema: "studio.outfit.v1", id: "fitness", category: "fitness", cut: "unisex", name: "Training set", description: "Gym clothes for a workout.", fit: "close training fit", limitation: "Not for an office.", hold: "The board shows a brand mark.", formality: "athletic", season: "all", occasions: ["workout"], activities: ["training"], environments: ["gym"], roles: ["a trainer"], pieces: [], colors: [], materials: [], footwear: "sneakers", accessories: [], characterStyles: [], file: null, sha256: null, version: 1, approval: { status: "pending_review", by: null, at: null } },
    ] as Outfit[];
    const r = await suggestOutfits("a formal dinner", async () => '{"picks":[{"id":"formal","why":"a ceremony"},{"id":"missing","why":"no"}]}', outfits);
    expect(r.picks.map((p) => p.id)).toEqual(["formal"]);
    expect(r.picks[0]!.why).toMatch(/ceremony/);
  });

  it("recommends a generic prop and leaves a held still out, without a project write", async () => {
    const props = [
      { id: "supplement-bottle", name: "Supplement bottle", prompt: "one plain white bottle for a supplement lesson", file: "ref_v1.png", status: "pending_review", hold: "" },
      { id: "keys", name: "Keys", prompt: "house keys with invented lettering", file: "ref_v1.png", status: "pending_review", hold: "invented lettering" },
      { id: "dinner-plate", name: "Dinner plate", prompt: "one empty plate for a food review", file: "ref_v1.png", status: "pending_review", hold: "" },
    ];
    const picks = await suggestProps("supplement education bottle", async () => { throw new Error("no paid call"); }, props);
    expect(picks.source).toBe("match");
    expect(picks.picks.map((pick) => pick.id)).toContain("supplement-bottle");
    expect(picks.picks.map((pick) => pick.id)).not.toContain("keys");
    expect(picks.picks[0]!.ready).toBe(false);
    expect(picks.unavailable).toMatch(/not approved/);
  });

  it("keeps a masculine actor out of a dress unless the brief asks for one", async () => {
    const outfits = [outfit("formal-evening", "feminine", "formal"), outfit("formal-evening-suit", "masculine", "formal"), outfit("everyday-unisex", "unisex", "everyday")];
    const suit = await suggestOutfits("a quiet evening interior", async () => { throw new Error("down"); }, outfits, { actorGender: "male" });
    expect(suit.picks.map((pick) => pick.id)).toEqual(["formal-evening-suit"]);
    const gown = await suggestOutfits("put him in an evening gown", async () => { throw new Error("down"); }, outfits, { actorGender: "male" });
    expect(gown.picks.map((pick) => pick.id)).toEqual(["formal-evening"]);
  });

  it("keeps a named kitchen and does not replace a pending hotel room", async () => {
    await createProject({ id: "places", displayName: "Places", format: fmt, brief: { topic: "a lesson in a bright kitchen" }, objective: "wellness educator" });
    const kitchen = await suggestLocations(await readProject("places"), async () => { throw new Error("down"); }, [place("modern-kitchen", "approved"), place("clinic-consult-room", "approved"), place("restaurant", "approved")]);
    expect(kitchen.picks.map((pick) => pick.id)).toEqual(["modern-kitchen"]);
    expect(kitchen.picks[0]!.ready).toBe(true);
    await createProject({ id: "hotel", displayName: "Hotel", format: fmt, brief: { topic: "a quiet night in a hotel room" }, objective: "short drama" });
    const room = await suggestLocations(await readProject("hotel"), async () => { throw new Error("down"); }, [place("hotel-room", "pending_review"), place("restaurant", "approved"), place("hotel-lobby", "approved")]);
    expect(room.picks.map((pick) => pick.id)).toEqual(["hotel-room"]);
    expect(room.picks[0]!.ready).toBe(false);
    expect(room.unavailable).toMatch(/none of those plates are approved/);
  });

  it("does not replace a held prop the brief named", async () => {
    const props = [
      { id: "keys", name: "Keys", prompt: "house keys", file: "ref_v2.png", status: "pending_review", hold: "stamped lettering" },
      { id: "handbag", name: "Handbag", prompt: "one bag", file: "ref_v1.png", status: "pending_review", hold: "" },
    ];
    const missed = await suggestProps("the character holds keys", async () => { throw new Error("down"); }, props);
    expect(missed.picks).toEqual([]);
    expect(missed.unavailable).toMatch(/keys/);
  });

  it("keeps shortlist score order and drops a zero score", () => {
    const items = [{ id: "alpha", t: "unrelated" }, { id: "gym", t: "gym" }, { id: "kitchen", t: "kitchen" }];
    const ranked = rankByMatch(items, (item) => item.id, (item) => item.t, "gym", null);
    expect(ranked.map((pick) => pick.id)).toEqual(["gym"]);
    expect(rankByMatch(items, (item) => item.id, (item) => item.t, "submarine", null)).toEqual([]);
  });

  it("does not treat the formality label as the word formal, and counts a brand once", () => {
    const outfits = [{ id: "casual", t: "formality casual" }, { id: "gown", t: "formality formal" }];
    expect(rankByMatch(outfits, (item) => item.id, (item) => item.t, "formal", null).map((pick) => pick.id)).toEqual(["gown"]);
    const brand = rankByMatch(
      [{ id: "brand", t: "zynava" }, { id: "words", t: "one two three four" }],
      (item) => item.id,
      (item) => item.t,
      "one two three four",
      "zynava",
    );
    expect(brand[0]!.id).toBe("words");
  });

  it("selects a mug by its short name and still reports held keys", async () => {
    const props = [
      { id: "handbag", name: "Handbag", prompt: "one bag", file: "ref_v1.png", status: "pending_review", hold: "" },
      { id: "mug", name: "Mug", prompt: "one mug", file: "ref_v1.png", status: "pending_review", hold: "" },
      { id: "keys", name: "Keys", prompt: "house keys", file: "ref_v1.png", status: "pending_review", hold: "stamped lettering" },
      { id: "dinner-plate", name: "Dinner plate", prompt: "one plate", file: "ref_v1.png", status: "pending_review", hold: "" },
    ];
    const mug = await suggestProps("a plain mug", async () => { throw new Error("down"); }, props);
    expect(mug.picks.map((pick) => pick.id)).toEqual(["mug"]);
    const both = await suggestProps("keys and a plate", async () => { throw new Error("AI budget for this video: stopped"); }, props);
    expect(both.fallback).toBe("budget-refusal");
    expect(both.picks.map((pick) => pick.id)).toEqual(["dinner-plate"]);
    expect(both.unavailable).toMatch(/keys/);
    expect(both.unavailable).toMatch(/held/);
  });

  it("does not tell the model a place was required when the brief named none", async () => {
    await createProject({ id: "open", displayName: "Open", format: fmt, brief: { topic: "a brand story" }, objective: "no room named" });
    let system = "";
    let user = "";
    await suggestLocations(await readProject("open"), async (text, body) => { system = text; user = body; throw new Error("down"); }, [place("story-hall", "approved"), place("brand-story-room", "approved"), place("modern-kitchen", "approved")]);
    expect(system).not.toMatch(/already limited/);
    expect(user.indexOf("brand-story-room")).toBeGreaterThanOrEqual(0);
    expect(user.indexOf("brand-story-room")).toBeLessThan(user.indexOf("story-hall"));
    expect(user).not.toContain("modern-kitchen");
  });
});
