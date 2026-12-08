import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import { compileFor } from "@/lib/testing/compile-fixture";
import { actorLockOn, continuityConflicts, identityOnly, keyframeRoute, lockIssues, lockPlanIssues, lockTags, lockedActorId, PERSON_RECIPE, shotLocks, type LockFacts } from "./continuity";
import { ProjectSchema, ShotSchema, type Project, type Shot } from "./schema";

const ok: LockFacts = { actor: () => ({ exists: true, portrait: true, approved: true }) };
const shot = (o: Record<string, unknown> = {}): Shot => ShotSchema.parse({ id: "s1", order: 1, durationS: 2.8, technique: "still-motion", imagePrompt: "Amber bottles on a pharmacy shelf.", recipe: { id: "z-image-turbo-portrait", inputs: { width: 1088, height: 1920 } }, ...o });
const cast = (o: Record<string, unknown> = {}) => shot({ refs: { characterId: "cast-hannah" }, ...o });
const project = (o: Record<string, unknown> = {}, shots: Shot[] = [shot()]): Project =>
  ProjectSchema.parse({ schema: "studio.project.v1", id: "demo", displayName: "Demo", format: { durationS: 30, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "cast-hannah", voiceId: null }], shots, createdAt: "t", updatedAt: "t", ...o });
const hannah = (promptIdentity = "") => ({ id: "cast-hannah", displayName: "Hannah", angles: {}, casting: { promptIdentity, avoid: "", howToUse: "", bestSettings: [] } }) as unknown as Actor;
const props = [
  { id: "bottle", name: "Multivitamin bottle", note: "small amber glass bottle" },
  { id: "pill", name: "Multivitamin pill", note: "white oblong tablet, a fifth of the height of a mug", sheetFile: "refs/prop-multivitamin-pill.png" },
  { id: "mug", name: "Coffee mug", note: "plain white" },
];

describe("D6: the cast of a shot is its own CHARACTER", () => {
  it("a product insert without CHARACTER has no actor, even in a project with a cast (s11, s14, s16 got Hannah)", () => {
    expect(actorLockOn(shot())).toBe(false);
    expect(lockedActorId(project(), shot())).toBeNull();
    expect(keyframeRoute(project(), shot())).toMatchObject({ recipeId: "z-image-turbo-portrait", identityActorId: null, rerouted: false });
  });
  it("a shot that names its CHARACTER has the actor lock on; the owner's tick wins either way", () => {
    expect(actorLockOn(cast())).toBe(true);
    expect(lockedActorId(project(), cast({ refs: { characterId: "cast-other" } }))).toBe("cast-other");
    expect(actorLockOn(cast({ lock: { actor: false } }))).toBe(false);
    // an explicit tick without CHARACTER takes the cast lead
    expect(lockedActorId(project(), shot({ lock: { actor: true } }))).toBe("cast-hannah");
    expect(actorLockOn(cast({ technique: "graphic", lock: { actor: true } }))).toBe(false);
  });
});

describe("D2/D3: props are only the ones the shot names", () => {
  const p = project({ continuity: { props } });
  it("a shot that names no props gets none: no prop text and no prop photo (s05 got the bottle, mug and pill)", () => {
    const L = shotLocks(p, cast({ imagePrompt: "Hannah at her office desk, typing." }));
    expect(L.props).toEqual([]);
    const c = compileFor(p, cast({ imagePrompt: "Hannah at her office desk, typing." }), [hannah()]);
    expect(c.refs.slots.filter((x) => x.source === "prop")).toEqual([]);
    expect(c.image).not.toMatch(/Props:|Image 3|pill|bottle|mug/);
  });
  it("named props come in with their photo, which fixes shape and colour, never size", () => {
    const L = shotLocks(p, cast({ lock: { props: ["pill"] } }));
    expect(L.props.map((x) => x.id)).toEqual(["pill"]);
    const c = compileFor(p, cast({ lock: { props: ["pill"] } }), [hannah()]);
    expect(c.refs.slots.find((x) => x.source === "prop")).toMatchObject({ key: "image2", id: "pill" });
    expect(c.image).toContain("Image 2 shows the exact Multivitamin pill for its shape and colour only; its size in this shot follows the description");
    expect(c.image).not.toMatch(/proportions|cap and plain label/);
  });
});

describe("D5/D12: identity is permanent; clothing and accessories are per shot", () => {
  const identity = "woman in her late 20s, very short dark-brown pixie cut, black glasses, wearing a plain mustard-yellow crew-neck sweater, natural skin.";
  it("the identity phrase loses clothing and glasses", () => {
    expect(identityOnly(identity)).toBe("woman in her late 20s, very short dark-brown pixie cut, natural skin");
  });
  it("no prompt line forces glasses (s02: asleep without glasses)", () => {
    const c = compileFor(project(), cast({ continuity: { mustNotAppear: ["glasses"] } }), [hannah(identity)]);
    // the Qwen recipe applies the negative, so "glasses" is only in the negative, never in the positive prompt
    expect(c.image).not.toMatch(/glasses/);
    expect(c.negative).toMatch(/^glasses,/);
    expect(c.image).toContain("keep this exact person (woman in her late 20s, very short dark-brown pixie cut, natural skin); Hannah appears once.");
  });
  it("a shot's wardrobe replaces the reference clothing, and the night shot keeps its own (s07)", () => {
    const p = project({ continuity: { wardrobe: "dusty-blue shirt" } });
    const day = compileFor(p, cast(), [hannah(identity)]).image;
    expect(day).toContain("Wardrobe: dusty-blue shirt; dress Hannah in this, not in the clothing of the reference images.");
    const night = compileFor(p, cast({ lock: { wardrobe: "grey pyjamas under a blanket" } }), [hannah(identity)]).image;
    expect(night).toContain("Wardrobe: grey pyjamas under a blanket;");
    expect(night).not.toContain("dusty-blue");
  });
});

describe("D1: the Director's MUST KEEP / MUST NOT APPEAR reach the prompts and the negative", () => {
  const actor = hannah("woman, pixie cut, black glasses");
  it("s02: 'no glasses (she is asleep)' and 'clocks with numbers' reach the negative; the positive says them only where the recipe has no working negative", () => {
    const s = cast({ technique: "broll-i2v", imagePrompt: "Hannah asleep in bed at dawn.", motionPrompt: "She breathes slowly.", continuity: { mustKeep: ["eyes closed"], mustNotAppear: ["glasses", "clocks with numbers"] } });
    const e = compileFor(project(), s, [actor]);
    expect(e.image).toContain("Must keep: eyes closed.");
    expect(e.image).not.toContain("Must not appear");
    expect(e.negative).toMatch(/glasses, clocks with numbers/);
    expect(e.negativeUse.image).toBe("applied");
    expect(e.notes.join(" ")).toMatch(/MUST NOT APPEAR goes to the image negative/);
    // a recipe whose negative cannot act (Z-Image zeroes it) must not hear the ban in the positive prompt
    const z = compileFor(project(), shot({ imagePrompt: "An empty bedroom at dawn.", continuity: { mustNotAppear: ["clocks with numbers"] } }), [], { image: "z-image-turbo-portrait" });
    expect(z.image).not.toContain("Must not appear");
    expect(z.image).not.toContain("clocks");
    expect(z.negativeUse.image).toBe("zeroed");
    expect(z.notes.join(" ")).toMatch(/cannot steer/);
    // the video model cannot negate: MUST NOT APPEAR stays out of the motion prompt
    expect(e.motion).toContain("Must keep: eyes closed.");
    expect(e.motion).not.toMatch(/clocks|glasses/);
  });
  it("a contradiction between the Director's lists and the locks blocks Regenerate instead of being dropped", () => {
    const p = project({ continuity: { props } });
    expect(continuityConflicts(shotLocks(p, cast({ continuity: { mustNotAppear: ["people"] } })))[0]).toMatch(/excludes people, but the actor lock is on/);
    expect(continuityConflicts(shotLocks(p, shot({ lock: { props: ["pill"] }, continuity: { mustNotAppear: ["pills"] } })))[0]).toMatch(/lists "pills", but the shot locks the prop Multivitamin pill/);
    expect(continuityConflicts(shotLocks(p, shot({ continuity: { mustKeep: ["Steam"], mustNotAppear: ["steam"] } })))[0]).toMatch(/both MUST KEEP and MUST NOT APPEAR/);
    expect(lockIssues(p, cast({ continuity: { mustNotAppear: ["people"] } }), ok).join()).toMatch(/excludes people/);
    expect(continuityConflicts(shotLocks(p, shot({ continuity: { mustNotAppear: ["people", "pills"] } })))).toEqual([]);
  });
});

describe("lock validation (blocks Regenerate)", () => {
  it("passes when every lock is valid", () => {
    expect(lockIssues(project(), cast(), ok)).toEqual([]);
    expect(lockIssues(project(), shot(), ok)).toEqual([]);
  });
  it("blocks a locked actor with no approved portrait, a missing actor, or no cast", () => {
    expect(lockIssues(project(), cast(), { actor: () => ({ exists: true, portrait: true, approved: false }) }).join()).toMatch(/not approved/);
    expect(lockIssues(project(), cast(), { actor: () => ({ exists: true, portrait: false, approved: false }) }).join()).toMatch(/no master portrait/);
    expect(lockIssues(project(), cast(), { actor: () => ({ exists: false, portrait: false, approved: false }) }).join()).toMatch(/not in the Actors library/);
    expect(lockIssues(project({ cast: [] }), shot({ lock: { actor: true } }), ok).join()).toMatch(/no cast/);
  });
  it("blocks a talking shot without its actor, an unknown set and unknown props", () => {
    expect(lockIssues(project(), shot({ technique: "talking" }), ok).join()).toMatch(/talking shot needs its actor/);
    expect(lockIssues(project(), shot({ lock: { setId: "moon-base" } }), ok).join()).toMatch(/not one of this project's locations/);
    expect(lockIssues(project(), shot({ lock: { props: ["ghost"] } }), ok).join()).toMatch(/Unknown prop: ghost/);
    expect(lockPlanIssues(project(), shot({ lock: { props: ["ghost"] }, recipe: null })).join()).toMatch(/Unknown prop/);
  });
  it("graphics and shots without a recipe have nothing to block", () => {
    expect(lockIssues(project(), shot({ technique: "graphic", recipe: null }), { actor: () => ({ exists: false, portrait: false, approved: false }) })).toEqual([]);
  });
});

describe("person-routing rule", () => {
  it("a cast shot on text-to-image is routed to Qwen-Image-Edit with the portrait as image 1", () => {
    const r = keyframeRoute(project(), cast());
    expect(r).toMatchObject({ recipeId: PERSON_RECIPE, portraitActorId: "cast-hannah", identityActorId: "cast-hannah", rerouted: true });
    expect(r.inputs).toEqual({ image: { $file: "refs/cast-hannah.png" } });
  });
  it("keeps a Qwen shot as written; an owner-ticked edit of an approved photo keeps that photo", () => {
    const own = keyframeRoute(project(), cast({ recipe: { id: PERSON_RECIPE, inputs: { image: { $file: "refs/cast-hannah.png" } } } }));
    expect(own).toMatchObject({ recipeId: PERSON_RECIPE, portraitActorId: "cast-hannah", rerouted: false });
    const edit = keyframeRoute(project(), shot({ lock: { actor: true }, recipe: { id: PERSON_RECIPE, inputs: { image: { $file: "refs/t1-src.png" } } } }));
    expect(edit).toMatchObject({ portraitActorId: null, identityActorId: "cast-hannah", rerouted: false });
  });
});

describe("locks in the prompt and the tag strip", () => {
  const actor = { id: "cast-hannah", displayName: "Hannah", angles: {}, casting: { promptIdentity: "woman in her late 20s, very short dark-brown pixie cut, black glasses, wearing a plain mustard-yellow crew-neck sweater, natural skin.", avoid: "", howToUse: "", bestSettings: [] } } as unknown as Actor;
  const p = project({ continuity: { wardrobe: "plain mustard-yellow crew-neck sweater", props: [{ id: "bottle", name: "Magnesium bottle", note: "small amber glass bottle, black cap, blank cream label" }] } });
  it("every prompt is built from the locks: actor, wardrobe, named props, camera and pose", () => {
    const s = cast({ camera: { size: "medium close-up", angle: "three-quarter left" }, lock: { props: ["bottle"], pose: "holding the bottle at chest height", lighting: "warm window light" } });
    const img = compileFor(p, s, [actor]).image;
    for (const t of ["Image 1 is the approved portrait of Hannah", "pixie cut", "Wardrobe: plain mustard-yellow", "Props: Magnesium bottle (small amber glass bottle, black cap, blank cream label)", "Camera: medium close-up, three-quarter left", "Pose: holding the bottle", "Lighting: warm window light", "Do not change: the person's face", "the Magnesium bottle's shape and colour"]) expect(img).toContain(t);
  });
  it("an actor-free shot has no actor lines; the tag strip shows every lock", () => {
    const s = shot();
    expect(compileFor(p, s, [actor]).image).not.toContain("Image 1 is");
    const tags = lockTags(shotLocks(p, cast({ camera: { size: "close-up", angle: "" } })), { actor: "Hannah" });
    expect(tags.map((t) => t.label)).toEqual(["Actor", "Wardrobe", "Set", "Props", "Light", "Camera", "Pose"]);
    expect(tags.find((t) => t.key === "actor")!.value).toBe("Hannah");
    expect(tags.find((t) => t.key === "set")!.value).toBe("none");
    expect(lockTags(shotLocks(p, s), {}).find((t) => t.key === "actor")!.value).toBe("off");
  });
  it("the camera style is saved per shot and written into the prompt lines and the tag", () => {
    const L = shotLocks(p, cast({ camera: { size: "close-up", angle: "front" }, lock: { cameraStyle: "handheld-selfie" } }));
    expect(compileFor(p, cast({ camera: { size: "close-up", angle: "front" }, lock: { cameraStyle: "handheld-selfie" } }), [actor]).image).toContain("Handheld selfie from the phone's front camera");
    expect(lockTags(L, {}).find((t) => t.key === "camera")!.value).toBe("close-up, front, handheld selfie");
    expect(compileFor(p, shot({ lock: { cameraStyle: "tripod" } }), [actor]).image).toContain("Locked-off tripod");
    expect(compileFor(p, shot(), [actor]).image).not.toContain("Do not change");
  });
});
