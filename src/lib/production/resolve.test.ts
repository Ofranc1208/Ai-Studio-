import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/actors/schema";
import { lockTags, shotLocks } from "@/lib/projects/continuity";
import { ProjectSchema, type Project } from "@/lib/projects/schema";
import { contractRevision, renderInputsHash } from "./contract";
import { lockTagsFromResolved, resolvePlan, resolveShot } from "./resolve";

const actor = (id: string, name: string) => ({ id, displayName: name, angles: {}, identity: { promptIdentity: "woman in her 30s, curly hair, wearing a red coat", baseWardrobe: "" }, casting: { avoid: "", direction: "", bestSettings: [] }, limitations: [] }) as unknown as Actor;
const facts = { actors: [actor("ana", "Ana"), actor("ben", "Ben")], locations: [] };

function project(o: Record<string, unknown> = {}): Project {
  return ProjectSchema.parse({
    schema: "studio.project.v1", id: "wrong-car", displayName: "The Wrong Car", createdAt: "t", updatedAt: "t",
    format: { durationS: 9, width: 1080, height: 1920, fps: 24, maxCutS: 3 },
    cast: [{ actorId: "ana" }],
    continuity: { wardrobe: "project default coat", wardrobes: [{ id: "rain", actorId: "ana", description: "navy raincoat, white sneakers", refFile: "refs/raincoat.png" }], props: [{ id: "keys", name: "Car keys", note: "silver key fob" }, { id: "car", name: "Silver hatchback" }] },
    storyScenes: [
      { id: "lot", order: 1, title: "Parking lot", purpose: "she tries the wrong car", timeOfDay: "midday", lighting: "hard sun", environment: "dry asphalt", cast: [{ actorId: "ana", wardrobeId: "rain", position: "walking in from frame left" }], props: ["keys", "car"], blocking: "two identical cars side by side" },
      { id: "home", order: 2, title: "Home", cast: [{ actorId: "ana", wardrobe: "grey hoodie" }] },
    ],
    shots: [
      { id: "s1", order: 1, durationS: 3, technique: "broll-i2v", sceneId: "lot", link: "new-scene", refs: { characterId: "ana" }, imagePrompt: "She walks to the cars.", state: { start: { action: "walking toward the cars", props: [{ id: "keys", where: "in her right hand" }] }, end: { action: "reaches the left car", positions: "at the driver's door of the left car", expression: "confident", props: [{ id: "keys", where: "in her right hand" }] } } },
      { id: "s2", order: 2, durationS: 3, technique: "broll-i2v", sceneId: "lot", link: "continuous", refs: { characterId: "ana" }, imagePrompt: "She pulls the handle.", state: { end: { expression: "confused" } } },
      { id: "s3", order: 3, durationS: 3, technique: "broll-i2v", sceneId: "home", link: "time-jump", refs: { characterId: "ana" }, imagePrompt: "At home, she laughs." },
    ],
    ...o,
  });
}

describe("one resolved shot specification from the contract", () => {
  it("connected shots start where the previous one ended; a time jump does not", () => {
    const [s1, s2, s3] = resolvePlan(project(), facts);
    expect(s1!.inherited).toEqual([]);
    expect(s2!.start).toMatchObject({ action: "reaches the left car", positions: "at the driver's door of the left car", expression: "confident", props: [{ id: "keys", where: "in her right hand" }] });
    expect(s2!.inherited).toEqual(["action", "positions", "expression", "props"]);
    expect(s3!.inherited).toEqual([]);
    expect(s3!.previous!.shotId).toBe("s2");
  });

  it("wardrobe: shot override > scene cast (with its photo) > project default; the photo never goes with a different text", () => {
    const p = project();
    const s1 = resolveShot(p, p.shots[0]!, facts);
    expect(s1.cast[0]).toMatchObject({ actorId: "ana", lead: true, wardrobe: { value: "navy raincoat, white sneakers", from: "scene" }, position: "walking in from frame left" });
    expect(s1.cast[0]!.wardrobeItem!.refFile).toBe("refs/raincoat.png");
    expect(s1.cast[0]!.identity).toBe("woman in her 30s, curly hair");
    const over = resolveShot(p, { ...p.shots[0]!, lock: { ...p.shots[0]!.lock, wardrobe: "soaked raincoat" } }, facts);
    expect(over.cast[0]).toMatchObject({ wardrobe: { value: "soaked raincoat", from: "shot" }, wardrobeItem: null });
    expect(resolveShot(p, p.shots[2]!, facts).cast[0]!.wardrobe).toEqual({ value: "grey hoodie", from: "scene" });
    const noScenes = project({ storyScenes: [], shots: [{ id: "s1", order: 1, durationS: 3, technique: "broll-i2v", refs: { characterId: "ana" }, imagePrompt: "x" }] });
    expect(resolveShot(noScenes, noScenes.shots[0]!, facts).cast[0]!.wardrobe).toEqual({ value: "project default coat", from: "project" });
  });

  it("scene light, time and environment reach the shot; a shot's own lighting wins", () => {
    const p = project();
    const s1 = resolveShot(p, p.shots[0]!, facts);
    expect(s1).toMatchObject({ lighting: { value: "hard sun", from: "scene" }, timeOfDay: "midday", environment: "dry asphalt", blocking: "two identical cars side by side", scene: { id: "lot", implicit: false } });
    expect(resolveShot(p, { ...p.shots[0]!, lock: { ...p.shots[0]!.lock, lighting: "golden hour" } }, facts).lighting).toEqual({ value: "golden hour", from: "shot" });
  });

  it("storyboard chips follow the resolved shot, not the older lock form (scene wardrobe and light, not the project default)", () => {
    const p = project();
    const shot = p.shots[0]!;
    const r = resolveShot(p, shot, facts);
    const older = lockTags(shotLocks(p, shot), { actor: "Ana" });
    const chips = lockTagsFromResolved(r, { actor: "Ana" });
    expect(older.find((t) => t.key === "wardrobe")!.value).toBe("project default coat");
    expect(older.find((t) => t.key === "lighting")!.value).toBe("set default");
    expect(chips.find((t) => t.key === "wardrobe")!.value).toBe("navy raincoat, white sneakers");
    expect(chips.find((t) => t.key === "lighting")!.value).toBe("hard sun");
    expect(chips.find((t) => t.key === "props")!.value).toBe("Car keys");
  });

  it("props: the shot's own and those its states place; advisory notes for discontinuities, never blocks", () => {
    const p = project();
    expect(resolveShot(p, p.shots[0]!, facts).props.map((x) => [x.id, x.start, x.end])).toEqual([["keys", "in her right hand", "in her right hand"]]);
    const moved = { ...p.shots[1]!, state: { ...p.shots[1]!.state, start: { action: "", positions: "", expression: "", props: [{ id: "keys", where: "on the car roof" }] } } };
    const r = resolveShot({ ...p, shots: [p.shots[0]!, moved, p.shots[2]!] }, moved, facts);
    expect(r.issues.join(" ")).toMatch(/keys ends shot s1 "in her right hand" but starts shot s2 "on the car roof"/);
    const other = resolveShot(p, { ...p.shots[2]!, refs: { ...p.shots[2]!.refs, with: ["ben"] } }, facts);
    expect(other.cast.map((c) => c.actorId)).toEqual(["ana", "ben"]);
    expect(other.issues.join(" ")).toMatch(/Ben is in shot s3 but not in the cast of scene home/);
  });

  it("the contract revision changes with the plan, not with execution state", () => {
    const p = project();
    const r = contractRevision(p);
    expect(r).toMatch(/^c2:/);
    expect(contractRevision({ ...p, shots: p.shots.map((s) => ({ ...s, candidates: [], selectedTakeId: "x" })) })).toBe(r);
    expect(contractRevision({ ...p, shots: p.shots.map((s) => ({ ...s, supplement: null })) })).toBe(r);
    expect(contractRevision({ ...p, shots: p.shots.map((s, i) => (i ? s : { ...s, supplement: { pack: "expression", id: "gentle-smile" } })) })).not.toBe(r);
    expect(contractRevision({ ...p, shots: p.shots.map((s, i) => (i ? s : { ...s, imagePrompt: "changed" })) })).not.toBe(r);
  });

  it("the render inputs hash changes when selected media, voice, captions or cuts change, even if the plan hash does not", () => {
    const p = project();
    const plan = contractRevision(p);
    const a = renderInputsHash(p);
    const withTake = { ...p, shots: p.shots.map((s, i) => (i ? s : { ...s, selectedTakeId: "t1", takes: [{ takeId: "t1", sha256: "aaa", file: "a.mp4" }] })) };
    expect(contractRevision(withTake)).toBe(plan);
    expect(renderInputsHash(withTake)).not.toBe(a);
    const otherTake = { ...withTake, shots: withTake.shots.map((s, i) => (i ? s : { ...s, selectedTakeId: "t2", takes: [{ takeId: "t1", sha256: "aaa", file: "a.mp4" }, { takeId: "t2", sha256: "bbb", file: "b.mp4" }] })) };
    expect(renderInputsHash(otherTake)).not.toBe(renderInputsHash(withTake));
    expect(renderInputsHash({ ...p, shots: p.shots.map((s, i) => (i ? s : { ...s, audio: { kind: "voiceTake", id: "v1", file: "l1.wav", sha256: "voice", version: null, note: "" } })) })).not.toBe(a);
    expect(renderInputsHash({ ...p, edit: { ...p.edit, captionsFile: "captions.ass" } })).not.toBe(a);
    expect(renderInputsHash({ ...p, edit: { ...p.edit, encode: { ...p.edit.encode, crf: 23 } } })).not.toBe(a);
    expect(renderInputsHash({ ...p, edit: { ...p.edit, cuts: [{ shotId: p.shots[0]!.id, inS: 0, durationS: 1, zoom: [1, 1] as [number, number], focus: [0.5, 0.5] as [number, number], focusTo: null, text: "" }] } })).not.toBe(a);
  });
});
