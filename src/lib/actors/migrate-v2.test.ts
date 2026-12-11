import { describe, expect, it } from "vitest";
import { approvalAuthority, effectiveApproval } from "@/lib/quality/approval";
import { classifyApproval, migrateActor, migrateVoice, withoutTestimonial, type RehabEntry } from "./migrate-v2";

const ver = (file: string) => ({ version: 1, file, sha256: `sha-${file}`, masterSha256: "m", at: "t" });
const rec = (file: string, approval: Record<string, unknown>) => ({ versions: [ver(file)], current: 1, approval });
const pending = { status: "pending_review", by: null, at: null };

const v1 = {
  schema: "studio.actor.v1",
  id: "cast-test",
  displayName: "Test Person",
  appearance: "Original fictional adult presenter, a man in his 50s, wearing a denim shirt. Synthetic (Z-Image-Turbo, seed 1), no celebrity likeness.",
  personality: "Trusted elder testimonial",
  references: { masterPortrait: "m.png", front: null, side: null, threeQuarter: null, waistUp: null, fullBody: null, voiceProfile: "v1", localVoiceProfile: "v2" },
  angles: { front: rec("angle_front_v1.png", { status: "approved", by: "Grok Bot (delegated by Oscar, t116u)", at: "t", pins: { "actor.angle": "x" } }) },
  packs: {
    expression: { "gentle-smile": rec("pack_expression_gentle-smile_v1.png", pending) },
    performance: { talking: rec("p.png", { status: "approved", by: "Studio auto-check", at: "t", pins: {} }) },
    interaction: {}, outfit: {},
    detail: { eyes: rec("pack_detail_eyes_v1.png", pending), "three-quarter-back-left": rec("pack_detail_tqbl_v1.png", pending) },
  },
  sample: { file: "s.mp4", sha256: "s", text: "", note: "", review: { status: "approved", by: "cast builder QA (Oscar t116u/t122u)", at: "t", pins: {} } },
  referenceVideo: null,
  casting: { goodFor: "x", tags: ["testimonial", "health"], ethnicity: "African American", ageRange: "50s", gender: "man", bio: "A retired coach. He tells you which fad helped him.", vibe: "warm", bestFormats: ["testimonial"], why: "y", howToUse: "z", avoid: "Avoid medical authority. Great for testimonials.", bestSettings: ["kitchen"], categories: ["home"], profile: { height: "", body: "stocky", hair: "", eyes: "", skin: "", style: "", occupation: "coach" }, promptIdentity: "a man in his 50s, short grey hair, denim shirt", voice: null },
  presentation: { subject: "presenter", pronoun: "His" },
  createdAt: "c", updatedAt: "u",
  license: { model: "Z", status: "cleared" },
  approval: { status: "approved", by: "Oscar", at: "t", pins: { "actor.masterPortrait": "m" } },
  productionHistory: [{ at: "t", event: "created" }],
};
const rehab: RehabEntry = {
  identity: { apparentAge: "mid-50s to about 60", hair: "short grey hair", baseWardrobe: "light denim button-up", distinguishing: ["salt-and-pepper beard"] },
  formats: ["presenter", "not-a-format"],
  potentialRoles: ["judge", "senior physician"],
  direction: "CU strongest.",
  cautions: ["similar look to cast-other"],
  limitations: [{ ref: "angle:profile", kind: "identity-drift", note: "grey drift", avoidUse: true }],
  doNotPairWith: [],
};

describe("actor v1 -> v2 migration", () => {
  it("records authority from the reviewer label without promoting anything to the owner", () => {
    expect(classifyApproval({ status: "approved", by: "Oscar" }).authority).toBe("owner");
    expect(classifyApproval({ status: "approved", by: "Grok Bot (delegated by Oscar, t116u)" })).toMatchObject({ authority: "delegated", delegation: "delegated by Oscar, t116u" });
    expect(classifyApproval({ status: "approved", by: "voice builder QA (Oscar t116u/t125u; machine checks, not heard by ear)" }).delegation).toMatch(/not heard by ear/);
    expect(classifyApproval({ status: "approved", by: "Studio auto-check" }).authority).toBe("automated");
    expect(classifyApproval({ status: "approved", by: "Grok Bot (plan-v6 gate)" }).authority).toBe("automated");
    expect(classifyApproval({ status: "approved", by: "Some Agent" }).authority).toBeUndefined();
    expect(classifyApproval({ status: "pending_review", by: null }).authority).toBeUndefined();
  });

  it("separates identity from casting, drops persona and testimonial wording, and keeps ids and history", () => {
    const a = migrateActor(v1, rehab, "2026-12-11T00:00:00.000Z");
    expect(a.schema).toBe("studio.actor.v2");
    expect(a.id).toBe("cast-test");
    expect(a.identity).toMatchObject({ apparentAge: "mid-50s to about 60", gender: "man", ethnicity: "African American", build: "stocky", baseWardrobe: "light denim button-up", promptIdentity: "a man in his 50s, short grey hair, denim shirt" });
    expect(a.casting).toEqual({ formats: ["presenter"], potentialRoles: ["judge", "senior physician"], direction: "CU strongest.", avoid: "Avoid medical authority.; similar look to cast-other", bestSettings: ["kitchen"], categories: ["home"], tags: ["health"] });
    expect(JSON.stringify(a)).not.toMatch(/retired coach|helped him|personality|"bio"|"vibe"|"goodFor"/);
    expect(a.references).toEqual({ masterPortrait: "m.png", voiceProfile: "v1", localVoiceProfile: "v2" });
    expect(a.productionHistory.map((h) => h.event)).toEqual(["created", "migrated_v2"]);
    expect(a.limitations).toHaveLength(1);
  });

  it("retires the face-and-hair crops as history and keeps the three-quarter back views", () => {
    const a = migrateActor(v1, rehab, "t");
    expect(Object.keys(a.packs.detail)).toEqual(["three-quarter-back-left"]);
    expect(a.retired).toEqual([expect.objectContaining({ file: "pack_detail_eyes_v1.png", sha256: "sha-pack_detail_eyes_v1.png", kind: "detail-crop" })]);
  });

  it("delegated approvals stay effective; an automated one no longer counts", () => {
    const a = migrateActor(v1, rehab, "t");
    expect(approvalAuthority(a.angles.front!.approval)).toBe("delegated");
    expect(effectiveApproval(a.angles.front!.approval, { "actor.angle": "x" }).status).toBe("approved");
    expect(effectiveApproval(a.packs.performance.talking!.approval, {}).status).toBe("pending_review");
    expect(a.approval.authority).toBe("owner");
    expect(a.sample!.review!.authority).toBe("delegated");
  });

  it("is repeatable: a v2 record is returned unchanged", () => {
    const once = migrateActor(v1, rehab, "t");
    expect(migrateActor(JSON.parse(JSON.stringify(once)), rehab, "later")).toEqual(once);
  });

  it("refuses an unknown schema", () => {
    expect(() => migrateActor({ ...v1, schema: "studio.actor.v9" }, rehab, "t")).toThrow(/unknown schema/);
  });

  it("voices gain authority and the audit's measurements once", () => {
    const voice = { schema: "studio.voice.v1", id: "v1", displayName: "V", actorId: null, engine: { id: "external-import", license: "paid", model: "m", provider: "Google Gemini TTS" }, characteristics: { speaker: "Orus", language: "English" }, samples: [{ file: "a.wav", sha256: "s", text: "Hi", createdAt: "t", approval: { status: "approved", by: "voice builder QA (Oscar t116u/t125u; machine checks, not heard by ear)", at: "t", pins: {} } }], createdAt: "t", updatedAt: "t", approval: { status: "approved", by: "Grok Bot (delegated by Oscar, t116u)", at: "t", pins: {} } };
    const m = [{ file: "a.wav", text: "Hi", wordsPerMinute: 150, medianPitchHz: 120, pitchVariationSemitones: 3, wordErrorRate: 0, clippedSamples: 0 }];
    const once = migrateVoice(voice, m, "audit", "t");
    expect(once.approval.authority).toBe("delegated");
    expect(once.samples[0]!.approval!.delegation).toMatch(/not heard by ear/);
    expect(once.measurements).toHaveLength(1);
    expect(migrateVoice(JSON.parse(JSON.stringify(once)), m, "audit", "later").measurements).toHaveLength(1);
  });
});

describe("testimonial wording", () => {
  it("drops sentences that speak from personal product experience", () => {
    expect(withoutTestimonial("Calm on camera. I use it every day. Good for kitchens.")).toBe("Calm on camera. Good for kitchens.");
  });
});
