import { describe, expect, it } from "vitest";
import { ActorSchema, CreateActorInput } from "./schema";

describe("ActorSchema", () => {
  it("parses a draft actor and does not default to approved", () => {
    const actor = ActorSchema.parse({
      schema: "studio.actor.v1",
      id: "zynava-presenter-01",
      displayName: "Avery Quinn",
      appearance: "fictional adult presenter",
      personality: "calm",
      references: {
        masterPortrait: null,
        front: null,
        side: null,
        threeQuarter: null,
        waistUp: null,
        fullBody: null,
        voiceProfile: null,
      },
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      license: { model: "Z-Image-Turbo", status: "cleared" },
      approval: { status: "pending_review", by: null, at: null },
      productionHistory: [],
    });
    expect(actor.approval.status).toBe("pending_review");
    expect(actor.packs).toEqual({ expression: {}, performance: {}, interaction: {}, outfit: {}, detail: {} });
    expect(actor.casting.categories).toEqual([]);
    expect(actor.casting.profile).toEqual({ height: "", body: "", hair: "", eyes: "", skin: "", style: "", occupation: "" });
  });
});

describe("CreateActorInput", () => {
  it("takes an optional presentation (subject, pronoun) and rejects unknown pronouns", () => {
    expect(CreateActorInput.parse({ id: "a-1", displayName: "A", presentation: { subject: "presenter", pronoun: "Her" } }).presentation?.pronoun).toBe("Her");
    expect(CreateActorInput.parse({ id: "a-1", displayName: "A" }).presentation).toBeUndefined();
    expect(() => CreateActorInput.parse({ id: "a-1", displayName: "A", presentation: { subject: "p", pronoun: "She" } })).toThrow();
  });
});
