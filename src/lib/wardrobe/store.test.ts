import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { pendingApproval } from "@/lib/quality/approval";
import { COLLECTION, COLLECTION_IDS } from "./collection";
import { listOutfits, outfitDir } from "./store";

describe("wardrobe library", () => {
  useTempLibrary();

  it("starts with one outfit in each category and can hold a second", async () => {
    const first = await listOutfits();
    expect(first.map((o) => o.id).sort()).toEqual([...COLLECTION_IDS].sort());
    expect(first.every((o) => o.approval.status === "pending_review")).toBe(true);
    const dir = outfitDir("everyday", "summer-linen");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "outfit.json"), JSON.stringify({
      schema: "studio.outfit.v1", id: "summer-linen", category: "everyday", version: 1, name: "Summer linen",
      description: "One linen shirt and trousers.", pieces: ["linen shirt"], colors: ["sand"], materials: ["linen"],
      footwear: "sandals", accessories: [], formality: "casual", season: "warm", occasions: ["daytime"], activities: ["walking"],
      characterStyles: ["easy"], environments: ["terrace"], file: null, sha256: null, approval: pendingApproval(),
    }));
    const second = await listOutfits();
    expect(second.filter((o) => o.category === "everyday").map((o) => o.id).sort()).toEqual([...COLLECTION.filter((item) => item.category === "everyday").map((item) => item.id), "summer-linen"].sort());
  });
});
