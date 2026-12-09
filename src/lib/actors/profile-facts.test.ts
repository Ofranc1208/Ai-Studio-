import { describe, expect, it } from "vitest";
import { mergeRecordedProfile, recordedProfile } from "./profile-facts";
import type { Actor } from "./schema";

function actor(partial: Partial<Actor> & { appearance: string; bio?: string }): Actor {
  return {
    appearance: partial.appearance,
    casting: {
      bio: partial.bio ?? "",
      promptIdentity: "",
      profile: { height: "", body: "", hair: "", eyes: "", skin: "", style: "", occupation: "" },
      goodFor: "", tags: [], ethnicity: "", ageRange: "", gender: "", vibe: "", bestFormats: [], why: "", howToUse: "", avoid: "", bestSettings: [], categories: [], voice: null,
    },
  } as unknown as Actor;
}

describe("recorded profile facts", () => {
  it("copies hair, skin, clothes and occupation that the text already states", () => {
    const facts = recordedProfile(actor({
      appearance: "warm brown skin, long straight black hair in a single braid over one shoulder, wearing a plain denim jacket",
      bio: "A community health worker who grew up on stories.",
    }));
    expect(facts.hair).toMatch(/long straight black hair/);
    expect(facts.skin).toMatch(/warm brown skin/);
    expect(facts.style).toMatch(/denim jacket/);
    expect(facts.occupation).toBe("community health worker");
    expect(facts.eyes).toBe("");
    expect(facts.height).toBe("");
    expect(facts.body).toBe("");
  });

  it("does not replace a sheet field that already has text", () => {
    const base = actor({ appearance: "brown eyes, short brown hair", bio: "A nurse who visits." });
    base.casting.profile.eyes = "recorded earlier";
    const merged = mergeRecordedProfile(base);
    expect(merged.actor.casting.profile.eyes).toBe("recorded earlier");
    expect(merged.filled).toContain("hair");
    expect(merged.filled).not.toContain("eyes");
  });
});
