import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import type { Location } from "@/lib/locations/store";
import { LocationProfileSchema } from "@/lib/locations/schema";
import { ProjectSchema, ShotSchema, type Project, type Shot } from "@/lib/projects/schema";
import { compileFor } from "@/lib/testing/compile-fixture";
import { motionWithoutText, negativeTerms } from "./compiler";
import type { Candidate } from "./references";

const maya = { id: "maya", displayName: "Maya", angles: {}, identity: { promptIdentity: "woman, 30s, curly hair, denim shirt", baseWardrobe: "" }, casting: { avoid: "fast cuts on her face", direction: "", bestSettings: [] }, limitations: [] } as unknown as Actor;
const cafe: Location = {
  profile: LocationProfileSchema.parse({ id: "cafe", displayName: "Cafe", layoutNote: "Counter left, window right.", lighting: "Soft window light.", palette: "warm wood", angleGuide: { front: "talking head", wide: "establish" }, watchOut: "Keep the menu board blank." }),
  plates: [{ angle: "front", file: "cafe_front_v1.png", version: 1, status: "approved" }, { angle: "master_wide", file: "cafe_master_wide_v1.png", version: 1, status: "approved" }],
  superseded: false,
};
const shot = (o: Record<string, unknown>): Shot => ShotSchema.parse({ id: "s1", order: 1, durationS: 2, technique: "broll-i2v", ...o });
const project = (shots: Shot[], o: Record<string, unknown> = {}): Project =>
  ProjectSchema.parse({ schema: "studio.project.v1", id: "demo", displayName: "Demo", createdAt: "t", updatedAt: "t", format: { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, locations: [{ locationId: "cafe" }], shots, ...o });

describe("one prompt compiler (image and motion from the same resolved shot)", () => {
  it("D9: with nothing to add, the shot's own words go in unchanged; nothing is guessed by keyword", () => {
    const s = shot({ technique: "still-motion", imagePrompt: "She holds two plain bottles." });
    expect(compileFor(project([s]), s, [], { image: "z-image-turbo-portrait" }).image).toBe("She holds two plain bottles.");
    const t = shot({ technique: "still-motion", imagePrompt: "A blender on the counter." });
    expect(compileFor(project([t]), t, [], { image: "z-image-turbo-portrait" }).image).not.toMatch(/dials|tidy|packaging/);
  });

  it("D8 and sets: only the set the shot names; the plate's camera guide comes from the camera fields, never the prose", () => {
    const named = shot({ technique: "talking", imagePrompt: "Maya at the cafe counter, front view", refs: { characterId: "maya" } });
    const c = compileFor(project([named]), named, [maya], { locations: [cafe] });
    expect(c.image).not.toContain("Setting:");
    expect(c.image).not.toContain("Brand look");
    const set = { ...named, lock: { ...named.lock, setId: "cafe" } };
    expect(compileFor(project([set]), set, [maya], { locations: [cafe] }).image).not.toContain("talking head");
    const framed = { ...set, camera: { size: "medium", angle: "front", move: "" } };
    const f = compileFor(project([framed]), framed, [maya], { locations: [cafe] });
    expect(f.image).toContain("Setting: Cafe. Counter left, window right.");
    expect(f.image).toContain("talking head");
    expect(f.image).toContain("Lighting: Soft window light.");
    expect(f.image).toContain("Avoid in this set: Keep the menu board blank.");
  });

  it("the image starts with the shot's words; the casting note never reaches an engine; the clothing-text rule is for stills only", () => {
    const s = shot({ imagePrompt: "A desk", motionPrompt: "slow push", refs: { characterId: "maya" } });
    const c = compileFor(project([s]), s, [maya]);
    expect(c.image.startsWith("A desk\n\n")).toBe(true);
    expect(c.image).not.toContain("fast cuts");
    expect(c.motion).not.toContain("fast cuts");
    expect(c.image).toContain("No printed text, letters or logos on clothing.");
    expect(c.motion).not.toContain("clothing");
    expect(c.imageSections.map((x) => x.label)).toEqual(["Shot", "References", "Hold", "Model rule"]);
  });

  it("talking motion keeps the camera words and the speaker in frame; text bans only in the negative; removals are listed", () => {
    const s = shot({ technique: "talking", imagePrompt: "x", motionPrompt: "Maya talks. The camera pushes in. Add the exact text as an overlay.", refs: { characterId: "maya" } });
    const c = compileFor(project([s]), s, [maya]);
    expect(c.motion).toMatch(/pushes in/);
    expect(c.motion).toContain("The speaker's head and shoulders stay fully in frame the whole time.");
    expect(c.motion).not.toMatch(/subtitle|caption|overlay|\b(her|she|his|he)\b/i);
    expect(c.negative).toMatch(/subtitles/);
    expect(c.notes.join(" ")).toMatch(/Removed from the motion prompt.*overlay/);
  });

  it("motion: action from start to end, emotional change, camera move and ending; not every visual detail again", () => {
    const s = shot({
      imagePrompt: "She stands at the left car.", motionPrompt: "She tugs the handle twice.", camera: { size: "medium", angle: "three-quarter left", move: "slow push in" }, performance: "a beat of disbelief, then embarrassment",
      refs: { characterId: "maya" }, lock: { wardrobe: "navy raincoat" },
      state: { start: { action: "hand on the door handle", expression: "confident" }, end: { action: "looking at the car beside it", expression: "embarrassed smile" } },
    });
    const c = compileFor(project([s]), s, [maya]);
    expect(c.motion).toContain("She tugs the handle twice.");
    expect(c.motion).toContain("From hand on the door handle to looking at the car beside it.");
    expect(c.motion).toContain("Expression changes from confident to embarrassed smile.");
    expect(c.motion).toContain("Camera: slow push in.");
    expect(c.motion).toContain("Performance: a beat of disbelief, then embarrassment.");
    expect(c.motion).not.toContain("navy raincoat");
    expect(c.image).toContain("At the first frame: hand on the door handle.");
    expect(c.image).toContain("Expression: confident.");
    expect(c.image).not.toContain("embarrassed");
  });

  it("scene master and other references are described by their real slot", () => {
    const s = shot({ imagePrompt: "Close on her face.", refs: { characterId: "maya" }, sceneId: null });
    const master: Candidate = { source: "scene-master", id: "s0", label: "scene master (s0)", path: "/fake/s0.png", sha256: "h0", why: "approved master", canvasOk: true };
    const c = compileFor(project([s]), s, [maya], { extra: [master] });
    expect(c.refs.slots.map((x) => `${x.key}:${x.source}`)).toEqual(["image:actor-master", "image2:scene-master", "image3:repeat"]);
    expect(c.image).toContain("Image 1 is the approved portrait of Maya");
    expect(c.image).toContain("Image 2 is this scene's established frame: keep its set, light, wardrobe and props; use the camera position described here, not image 2's.");
  });

  it("an editorial must-keep note stays out of the image and the motion prompt; a visual keep stays", () => {
    const s = shot({
      imagePrompt: "She sits by the window.",
      motionPrompt: "She turns her head.",
      continuity: { mustKeep: ["eyes closed", "L1 is voice-over only", "Text is an overlay", "green blouse"], mustNotAppear: [] },
    });
    const c = compileFor(project([s]), s, [maya]);
    expect(c.image).toContain("eyes closed");
    expect(c.image).toContain("green blouse");
    expect(c.image).not.toMatch(/voice-over|overlay/);
    expect(c.motion).toContain("eyes closed");
    expect(c.motion).not.toMatch(/voice-over|overlay/);
    expect(c.notes.join(" ")).toMatch(/voice-over/);
    expect(c.notes.join(" ")).toMatch(/overlay/);
  });

  it("dialogue in quotes and asks for written words never reach the video model", () => {
    expect(motionWithoutText("Diego speaks to camera. Matching his mouth to the words in LINE L1. The camera pushes in.").text).toBe("Diego speaks to camera. The camera pushes in.");
    expect(motionWithoutText("Her mouth moves only while speaking: “Is it cheap? Not really.” Keep her identity.").text).toBe("Her mouth moves only while speaking. Keep her identity.");
    expect(motionWithoutText("She speaks one short line at a natural pace.").text).toBe("She speaks one short line at a natural pace.");
  });

  it("negative terms: each once, in order, first spelling kept", () => {
    expect(negativeTerms(["blurry, Logos", "text", "logos, captions", ""])).toBe("blurry, Logos, text, captions");
  });

  it("a later connected shot with its own start action does not get the scene opening pose; a time jump with an empty start still may", () => {
    const scenes = [{
      id: "living-room", order: 0, title: "Living room", purpose: "", locationId: "cafe", setting: "", timeOfDay: "afternoon", lighting: "soft window light", environment: "",
      cast: [{ actorId: "maya", wardrobeId: null, wardrobe: "", appearance: "", position: "sitting on the couch" }],
      props: [], blocking: "Maya sits on the couch facing the window", masterShotId: null,
    }];
    const s1 = shot({ id: "s1", order: 1, sceneId: "living-room", link: "new-scene", refs: { characterId: "maya" }, imagePrompt: "Wide of the room.", state: { start: { action: "sitting on the couch", positions: "on the couch" }, end: { action: "standing", positions: "" } } });
    const s2 = shot({ id: "s2", order: 2, sceneId: "living-room", link: "same-scene", refs: { characterId: "maya" }, imagePrompt: "She walks to the door.", state: { start: { action: "walking to the door", positions: "" }, end: { action: "hand on the handle", positions: "" } } });
    const s3 = shot({ id: "s3", order: 3, sceneId: "living-room", link: "time-jump", refs: { characterId: "maya" }, imagePrompt: "Later that night.", state: { start: { action: "", positions: "" }, end: { action: "", positions: "" } } });
    const p = project([s1, s2, s3], { storyScenes: scenes });
    const c1 = compileFor(p, s1, [maya], { locations: [cafe] });
    const c2 = compileFor(p, s2, [maya], { locations: [cafe] });
    const c3 = compileFor(p, s3, [maya], { locations: [cafe] });
    expect(c1.image).toContain("sitting on the couch");
    expect(c2.image).toContain("walking to the door");
    expect(c2.image).not.toMatch(/sits on the couch|sitting on the couch/);
    expect(c3.image).toContain("Maya sits on the couch facing the window");
    expect(c3.image).toContain("Maya: sitting on the couch.");
  });

  it("a people-free insert keeps only what that camera sees, and a speaking direction survives", () => {
    const scenes = [{
      id: "park", order: 0, title: "Park", purpose: "", locationId: null, setting: "A gravel path through the park.", timeOfDay: "afternoon", lighting: "Dappled light from above.", environment: "Hannah walks the path.",
      cast: [{ actorId: "maya", wardrobeId: null, wardrobe: "blue coat", appearance: "", position: "on the path" }],
      props: [], blocking: "Hannah stands on the path.", masterShotId: null,
    }];
    const walk = shot({ id: "s1", order: 1, sceneId: "park", link: "new-scene", refs: { characterId: "maya" }, imagePrompt: "Maya on the path.", motionPrompt: "She walks.", state: { end: { action: "walking", expression: "calm", positions: "centre of the path" } } });
    const canopy = shot({
      id: "s2", order: 2, sceneId: "park", link: "continuous", refs: { characterId: null }, camera: { size: "close-up", angle: "from below", move: "locked" },
      imagePrompt: "Leaves fill the frame, seen from below. Play seconds 0-3 of the walk. Put the voice-over on this shot.",
      motionPrompt: "Leaf edges move gently. She speaks one short line at a natural pace.",
      continuity: { mustNotAppear: ["a person"] },
    });
    const c = compileFor(project([walk, canopy], { storyScenes: scenes }), canopy, [maya], { image: "z-image-turbo-portrait" });
    expect(c.image).toContain("Leaves fill the frame, seen from below.");
    expect(c.image).toContain("Dappled light from above.");
    expect(c.image).not.toMatch(/path|Maya|Hannah|walking|voice-over|Play seconds|Must not appear|person/i);
    expect(c.motion).toContain("She speaks one short line at a natural pace.");
    expect(c.motion).toContain("Leaf edges move gently.");
    expect(c.motion).not.toMatch(/path|Maya|Hannah/);
  });
});
