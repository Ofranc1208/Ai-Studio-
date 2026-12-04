import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import { DEFAULT_PROFILES } from "@/lib/brands/brands";
import { enginePrompts, type ProductionContext } from "./context";
import { actorLockOn, describesPerson, identityOnly, keyframeRoute, lockIssues, lockPromptLines, lockTags, lockedActorId, PERSON_RECIPE, shotLocks, type LockFacts } from "./continuity";
import { parseIdentity } from "./identity-check";
import { ProjectSchema, ShotSchema, type Project, type Shot } from "./schema";

const ok: LockFacts = { actor: () => ({ exists: true, portrait: true, approved: true }) };
const shot = (o: Record<string, unknown> = {}): Shot => ShotSchema.parse({ id: "s1", order: 1, durationS: 2.8, technique: "still-motion", imagePrompt: "Amber bottles on a pharmacy shelf.", recipe: { id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920 } }, ...o });
const project = (o: Record<string, unknown> = {}, shots: Shot[] = [shot()]): Project =>
  ProjectSchema.parse({ schema: "studio.project.v1", id: "demo", displayName: "Demo", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "cast-hannah", voiceId: null }], shots, createdAt: "t", updatedAt: "t", ...o });

describe("continuity locks: actor on/off", () => {
  it("is on by default when the project has a cast, off without one, and the project default can be changed", () => {
    expect(actorLockOn(project(), shot())).toBe(true);
    expect(actorLockOn(project({ cast: [] }), shot())).toBe(false);
    expect(actorLockOn(project({ continuity: { actorLock: false } }), shot())).toBe(false);
  });
  it("a shot can turn it off (product-only) or on; graphics and people-free shots start off", () => {
    expect(actorLockOn(project(), shot({ lock: { actor: false } }))).toBe(false);
    expect(actorLockOn(project({ continuity: { actorLock: false } }), shot({ lock: { actor: true } }))).toBe(true);
    expect(actorLockOn(project(), shot({ technique: "graphic", lock: { actor: true } }))).toBe(false);
    expect(actorLockOn(project(), shot({ continuity: { mustNotAppear: ["text", "people"] } }))).toBe(false);
  });
  it("a locked shot without its own actor gets the cast lead", () => {
    expect(lockedActorId(project(), shot())).toBe("cast-hannah");
    expect(lockedActorId(project(), shot({ refs: { characterId: "cast-other" } }))).toBe("cast-other");
    expect(lockedActorId(project(), shot({ lock: { actor: false } }))).toBeNull();
  });
});

describe("lock validation (blocks Regenerate)", () => {
  it("passes when every lock is valid", () => {
    expect(lockIssues(project(), shot(), ok)).toEqual([]);
  });
  it("blocks a locked actor with no approved portrait, a missing actor, or no cast", () => {
    expect(lockIssues(project(), shot(), { actor: () => ({ exists: true, portrait: true, approved: false }) }).join()).toMatch(/not approved/);
    expect(lockIssues(project(), shot(), { actor: () => ({ exists: true, portrait: false, approved: false }) }).join()).toMatch(/no master portrait/);
    expect(lockIssues(project(), shot(), { actor: () => ({ exists: false, portrait: false, approved: false }) }).join()).toMatch(/not in the Actors library/);
    expect(lockIssues(project({ cast: [], continuity: { actorLock: true } }), shot(), ok).join()).toMatch(/no cast/);
  });
  it("blocks a person in the prompt when the actor lock is off (never text-to-image for people)", () => {
    const s = shot({ lock: { actor: false }, imagePrompt: "The actress stands in the aisle holding a bottle." });
    expect(lockIssues(project(), s, ok).join()).toMatch(/describes a person but the actor lock is off/);
    expect(lockIssues(project(), shot({ lock: { actor: false } }), ok)).toEqual([]);
  });
  it("blocks a talking shot without its actor, an unknown set and unknown props", () => {
    expect(lockIssues(project(), shot({ technique: "talking", lock: { actor: false } }), ok).join()).toMatch(/talking shot needs its actor/);
    expect(lockIssues(project(), shot({ lock: { setId: "moon-base" } }), ok).join()).toMatch(/not one of this project's locations/);
    expect(lockIssues(project(), shot({ lock: { props: ["ghost"] } }), ok).join()).toMatch(/Unknown prop: ghost/);
  });
  it("graphics and shots without a recipe have nothing to validate", () => {
    expect(lockIssues(project(), shot({ technique: "graphic", recipe: null }), { actor: () => ({ exists: false, portrait: false, approved: false }) })).toEqual([]);
  });
  it("person words: 'no people' is not a person", () => {
    expect(describesPerson("Shelf of bottles, no people in frame.")).toBe(false);
    expect(describesPerson("She holds the bottle.")).toBe(true);
  });
});

describe("person-routing rule", () => {
  it("a locked person shot on text-to-image is routed to Qwen-Image-Edit with the portrait as image 1", () => {
    const r = keyframeRoute(project(), shot());
    expect(r).toMatchObject({ recipeId: PERSON_RECIPE, portraitActorId: "cast-hannah", identityActorId: "cast-hannah", rerouted: true });
    expect(r.inputs).toEqual({ image: { $file: "refs/cast-hannah.png" } });
  });
  it("keeps a Qwen shot as written; with its own actor the portrait replaces image 1", () => {
    const own = keyframeRoute(project(), shot({ refs: { characterId: "cast-hannah" }, recipe: { id: PERSON_RECIPE, inputs: { image: { $file: "refs/cast-hannah.png" } } } }));
    expect(own).toMatchObject({ recipeId: PERSON_RECIPE, portraitActorId: "cast-hannah", rerouted: false });
    // an edit of an approved photo of the actor (no characterId) keeps that photo, still identity-checked
    const edit = keyframeRoute(project(), shot({ recipe: { id: PERSON_RECIPE, inputs: { image: { $file: "refs/t1-src.png" } } } }));
    expect(edit).toMatchObject({ portraitActorId: null, identityActorId: "cast-hannah", rerouted: false });
  });
  it("an unlocked shot keeps text-to-image and gets no identity check", () => {
    expect(keyframeRoute(project(), shot({ lock: { actor: false } }))).toMatchObject({ recipeId: "z-image-turbo-portrait", identityActorId: null, rerouted: false });
  });
});

describe("locks in the prompt and the tag strip", () => {
  const actor = { id: "cast-hannah", displayName: "Hannah", angles: {}, casting: { promptIdentity: "woman in her late 20s, very short dark-brown pixie cut, black glasses, wearing a plain mustard-yellow crew-neck sweater, natural skin.", avoid: "", howToUse: "", bestSettings: [] } } as unknown as Actor;
  const p = project({ continuity: { wardrobe: "plain mustard-yellow crew-neck sweater", props: [{ id: "bottle", name: "Magnesium bottle", note: "small amber glass bottle, black cap, blank cream label" }] } });
  const ctx: ProductionContext = { brand: DEFAULT_PROFILES.zynava!, actors: [actor], locations: [], topic: "magnesium supplements", lockProject: p };
  it("every prompt is built from the locks: actor, wardrobe, props, camera and pose", () => {
    const s = shot({ camera: { size: "medium close-up", angle: "three-quarter left" }, lock: { pose: "holding the bottle at chest height", lighting: "warm window light" } });
    const img = enginePrompts(ctx, s).image;
    for (const t of ["Image 1 is the approved portrait of Hannah", "pixie cut", "Wardrobe: plain mustard-yellow", "Props: Magnesium bottle (small amber glass bottle, black cap, blank cream label)", "Camera: medium close-up, three-quarter left", "Pose: holding the bottle", "Lighting: warm window light"]) expect(img).toContain(t);
    // locked props keep labels blank: the clean name label is added in the edit, not painted by the model
    expect(img).not.toContain("single word MAGNESIUM");
  });
  it("wardrobe is its own lock (the identity phrase loses its clothing) and swaps per shot", () => {
    expect(identityOnly(actor.casting.promptIdentity)).not.toMatch(/sweater/);
    expect(enginePrompts(ctx, shot({ lock: { wardrobe: "navy denim jacket" } })).image).toContain("Wardrobe: navy denim jacket");
  });
  it("an actor-free shot has no actor lines; the tag strip shows every lock", () => {
    const s = shot({ lock: { actor: false, props: [] } });
    expect(enginePrompts(ctx, s).image).not.toContain("Image 1 is");
    const tags = lockTags(shotLocks(p, shot({ camera: { size: "close-up", angle: "" } })), { actor: "Hannah" });
    expect(tags.map((t) => t.label)).toEqual(["Actor", "Wardrobe", "Set", "Props", "Light", "Camera", "Pose"]);
    expect(tags.find((t) => t.key === "actor")!.value).toBe("Hannah");
    expect(lockTags(shotLocks(p, s), {}).find((t) => t.key === "actor")!.value).toBe("off");
  });
});

describe("camera style and must-not-change", () => {
  const p = project({ continuity: { wardrobe: "mustard sweater", props: [{ id: "bottle", name: "Magnesium bottle" }] } });
  it("the camera style is saved per shot and written into the prompt lines and the tag", () => {
    const L = shotLocks(p, shot({ camera: { size: "close-up", angle: "front" }, lock: { cameraStyle: "handheld-selfie" } }));
    expect(lockPromptLines(L, { displayName: "Hannah", promptIdentity: "" }, null)).toContain("Handheld selfie from the phone's front camera");
    expect(lockTags(L, {}).find((t) => t.key === "camera")!.value).toBe("close-up, front, handheld selfie");
    expect(lockPromptLines(shotLocks(p, shot({ lock: { cameraStyle: "tripod" } })), null, null)).toContain("Locked-off tripod");
  });
  it("the prompt restates which reference parts must not change", () => {
    const line = lockPromptLines(shotLocks(p, shot()), { displayName: "Hannah", promptIdentity: "" }, null);
    expect(line).toMatch(/Do not change: the person's face, .*moles, hairstyle.*glasses.*; the wardrobe as described; the Magnesium bottle: shape, size, colour, cap and plain label\./);
    expect(lockPromptLines(shotLocks(p, shot({ lock: { actor: false, props: [] } })), null, null)).not.toContain("Do not change");
  });
});

describe("identity check verdict", () => {
  it("passes the same person and rejects drift (new person, hair, glasses, extra people)", () => {
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "glassesMatch": true, "people": 1}').ok).toBe(true);
    const bad = parseIdentity('{"samePerson": false, "hairMatches": false, "glassesMatch": true, "people": 1, "note": "long wavy hair"}');
    expect(bad.ok).toBe(false);
    expect(bad.why).toMatch(/different person, hair changed: long wavy hair/);
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "glassesMatch": true, "people": 2}').ok).toBe(false);
    expect(parseIdentity("no json").ok).toBe(false);
  });
});
