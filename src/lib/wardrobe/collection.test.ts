import { describe, expect, it } from "vitest";
import { rankByMatch } from "@/lib/projects/suggest";
import { BOARD_ORDER, COLLECTION } from "./collection";
import { boardPrompt, wardrobeVisual } from "./instruction";

function outfitText(item: (typeof COLLECTION)[number]): string {
  return [item.name, item.description, wardrobeVisual(item), item.formality, item.occasions.join(" "), item.activities.join(" "), item.roles.join(" "), item.environments.join(" ")].join(" ");
}

describe("wardrobe collection", () => {
  it("holds thirty outfits and builds the board prompt from the garment fields", () => {
    expect(COLLECTION).toHaveLength(30);
    expect(COLLECTION.filter((item) => item.cut === "masculine")).toHaveLength(12);
    expect(COLLECTION.filter((item) => item.cut === "feminine")).toHaveLength(12);
    expect(COLLECTION.filter((item) => item.cut === "unisex")).toHaveLength(6);
    expect(new Set(COLLECTION.map((item) => item.id)).size).toBe(30);
    expect(BOARD_ORDER.slice(0, 6).every((id) => id.startsWith("everyday-"))).toBe(true);
    expect(BOARD_ORDER.at(-1)).toBe("sleep-feminine");
    for (const item of COLLECTION) {
      expect(item.prompt).toBe(boardPrompt(item));
      expect(item.prompt).toMatch(/exactly \d+ items/);
      expect(item.prompt).toContain("Clothing only");
      expect(item.pieces.length).toBeGreaterThan(0);
      expect(item.fit.length).toBeGreaterThan(0);
      expect(item.occasions.length).toBeGreaterThan(0);
      expect(item.limitation.length).toBeGreaterThan(0);
      expect(wardrobeVisual(item)).toContain(item.pieces[0]!);
    }
    expect(COLLECTION.filter((item) => item.hold).map((item) => item.id).sort()).toEqual(["everyday-masculine", "fitness-masculine", "formal-tuxedo", "professional-masculine"]);
  });

  it("ranks a workout toward training clothes and a presentation toward a suit", () => {
    const gym = rankByMatch(COLLECTION, (item) => item.id, outfitText, "athletic presenter sports nutrition workout", null, 3);
    expect(gym.map((pick) => pick.id).join(" ")).toMatch(/fitness/);
    const business = rankByMatch(COLLECTION, (item) => item.id, outfitText, "business financial presentation office meeting", null, 3);
    expect(business.map((pick) => pick.id).join(" ")).toMatch(/professional/);
    const food = rankByMatch(COLLECTION, (item) => item.id, outfitText, "food review cooking demonstration in the kitchen", null, 3);
    expect(food.map((pick) => pick.id).join(" ")).toMatch(/home|polo/);
    const drama = rankByMatch(COLLECTION, (item) => item.id, outfitText, "cinematic short drama formal evening ceremony", null, 3);
    expect(drama.map((pick) => pick.id).join(" ")).toMatch(/formal/);
  });
});
