import { describe, expect, it, vi } from "vitest";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { COLLECTION_IDS } from "@/lib/wardrobe/collection";
import { generateActorLook, generatePropReference, generateWardrobeBoard, LOCATION_MASTERS, WARDROBE_BOARDS } from "./continue";

vi.mock("@/lib/comfy/client", () => ({}));

describe("library continuation", () => {
  useTempLibrary();

  it("previews a shared board and an actor look without calling ComfyUI", async () => {
    await seedActor("a1");
    const board = await generateWardrobeBoard("everyday-masculine", 42001, true);
    expect(board).toMatchObject({ dryRun: true, id: "everyday-masculine", seed: 42001 });
    const look = await generateActorLook("a1", "everyday-masculine", 42011, true);
    expect(look).toMatchObject({ dryRun: true, actorId: "a1", id: "everyday-masculine" });
    expect(WARDROBE_BOARDS).toEqual(COLLECTION_IDS);
    expect(LOCATION_MASTERS.map((s) => s.id)).toContain("coastal-living");
    const prop = await generatePropReference({ id: "mug", name: "Mug", prompt: "Exactly one mug." }, 44001, true);
    expect(prop).toMatchObject({ dryRun: true, id: "mug" });
    expect(JSON.stringify(prop)).not.toMatch(/sheetFile/);
  });
});
