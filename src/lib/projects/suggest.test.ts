import { describe, expect, it } from "vitest";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { parsePicks, rankByMatch, suggestCast, suggestOutfits, suggestProps } from "./suggest";
import type { Outfit } from "@/lib/wardrobe/schema";
import { createProject, readProject } from "./store";

describe("top-3 suggestions", () => {
  useTempLibrary();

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
    await seedActor("ann", { approve: true });
    await seedActor("bob", { approve: true });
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
    expect(off.picks.length).toBe(2);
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
  });
});
