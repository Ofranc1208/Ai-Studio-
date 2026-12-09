import { describe, expect, it } from "vitest";
import { lookState, outfitReferenceOk } from "./looks";
import type { AngleVersion } from "@/lib/actors/schema";

function version(partial: Partial<AngleVersion>): AngleVersion {
  return { version: 1, file: "pack_outfit_everyday_v1.png", sha256: "a", masterSha256: "master", outfitSha256: "outfit", recipeId: null, recipeFingerprint: null, seed: null, promptId: null, prompt: "", at: "2026-12-08T00:00:00.000Z", ...partial };
}

describe("fitted look freshness", () => {
  it("reuses only a look whose record names this master and this outfit", () => {
    expect(lookState(version({}), "master", "outfit")).toBe("current");
    expect(lookState(version({ outfitSha256: "old" }), "master", "outfit")).toBe("outdated");
    expect(lookState(version({ masterSha256: "older" }), "master", "outfit")).toBe("outdated");
  });

  it("does not invent an outfit hash that the generation record never stored", () => {
    expect(lookState(version({ outfitSha256: null }), "master", "outfit")).toBe("unpinned");
    expect(lookState(null, "master", "outfit")).toBe("missing");
  });

  it("does not treat a pending or outdated look as an approved reference", () => {
    expect(outfitReferenceOk("current", true)).toBe(true);
    expect(outfitReferenceOk("current", false)).toBe(false);
    expect(outfitReferenceOk("unpinned", true)).toBe(false);
    expect(outfitReferenceOk("outdated", true)).toBe(false);
  });
});
