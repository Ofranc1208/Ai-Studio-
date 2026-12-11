import { describe, expect, it } from "vitest";
import { ActorSchema, CreateActorInput } from "./schema";

describe("ActorSchema", () => {
  const base = {
    schema: "studio.actor.v2",
    id: "zynava-presenter-01",
    displayName: "Avery Quinn",
    references: { masterPortrait: null, voiceProfile: null },
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    license: { model: "Z-Image-Turbo", status: "cleared" },
    approval: { status: "pending_review", by: null, at: null },
    productionHistory: [],
  };

  it("parses a draft actor and does not default to approved", () => {
    const actor = ActorSchema.parse(base);
    expect(actor.approval.status).toBe("pending_review");
    expect(actor.packs).toEqual({ expression: {}, performance: {}, interaction: {}, outfit: {}, detail: {} });
    expect(actor.identity).toMatchObject({ apparentAge: "", promptIdentity: "", distinguishing: [] });
    expect(actor.casting).toMatchObject({ formats: [], potentialRoles: [], categories: [] });
    expect(actor.limitations).toEqual([]);
    expect(actor.retired).toEqual([]);
  });

  it("refuses a v1 record instead of reading it with guessed defaults", () => {
    expect(() => ActorSchema.parse({ ...base, schema: "studio.actor.v1", appearance: "x", personality: "y" })).toThrow();
  });

  it("keeps identity apart from casting and refuses unknown formats and limitation kinds", () => {
    expect(() => ActorSchema.parse({ ...base, casting: { formats: ["testimonial"] } })).toThrow();
    expect(() => ActorSchema.parse({ ...base, limitations: [{ ref: "master", kind: "vibe", note: "x" }] })).toThrow();
    const a = ActorSchema.parse({ ...base, identity: { apparentAge: "mid 30s" }, limitations: [{ ref: "angle:back", kind: "defect", note: "two left hands", avoidUse: true }] });
    expect(a.identity.apparentAge).toBe("mid 30s");
    expect(a.limitations[0]!.avoidUse).toBe(true);
  });
});

describe("CreateActorInput", () => {
  it("takes an optional presentation (subject, pronoun) and rejects unknown pronouns", () => {
    expect(CreateActorInput.parse({ id: "a-1", displayName: "A", presentation: { subject: "presenter", pronoun: "Her" } }).presentation?.pronoun).toBe("Her");
    expect(CreateActorInput.parse({ id: "a-1", displayName: "A" }).presentation).toBeUndefined();
    expect(() => CreateActorInput.parse({ id: "a-1", displayName: "A", presentation: { subject: "p", pronoun: "She" } })).toThrow();
  });
});
