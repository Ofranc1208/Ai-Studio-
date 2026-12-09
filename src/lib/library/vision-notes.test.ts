import { describe, expect, it } from "vitest";
import { composeVision, noteForHash, parseVisionReply, type VisionFile } from "./vision-notes";

const file: VisionFile = {
  schema: "studio.vision-notes.v1",
  kind: "actor",
  id: "a1",
  notes: [{ sha256: "abc12345", role: "master", outfitId: "", seen: "short dark hair", suitability: "tech reviews", placement: "", limits: "", at: "2026-12-08T00:00:00.000Z" }],
};

describe("vision notes", () => {
  it("skips a picture whose hash is already stored", () => {
    expect(noteForHash(file, "abc12345")?.seen).toBe("short dark hair");
    expect(noteForHash(file, "otherhash")).toBeNull();
  });

  it("keeps suitability from the record and seen from the picture", () => {
    const draft = parseVisionReply(`{"seen":"camel cardigan","suitability":"a lawyer","placement":"on a stage","limits":"extra shoe"}`);
    expect(draft).not.toBeNull();
    const note = composeVision("actor", draft!, "skeptical tech reviews");
    expect(note.seen).toBe("camel cardigan");
    expect(note.suitability).toBe("skeptical tech reviews");
    expect(note.placement).toBe("");
    expect(note.limits).toBe("extra shoe");
    const place = composeVision("location", draft!, "a quiet conversation");
    expect(place.placement).toBe("on a stage");
    expect(place.suitability).toBe("a quiet conversation");
  });
});
