import { describe, expect, it } from "vitest";
import { candidateFreshness, clipSource, editedFields, keyframeSource, takeFreshness } from "@/lib/projects/baseline";
import { patchShot } from "@/lib/projects/edit-shot";
import type { Take } from "@/lib/projects/schema";
import { findShot } from "@/lib/projects/shots";
import { readProject, writeProject } from "@/lib/projects/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { importDirector } from "./apply";

const PASTE = `PROJECT
ID: vd-test
TITLE: VD test
DURATION: 5
HOOK: 3

HOOK OPTIONS
1. One
2. Two
3. Three

CLAIM C1
STATUS: VERIFIED
SOURCE: NIH ODS
TEXT: UVB does not pass through glass.

LINE L1
NARRATION: Sunny window. Making any?

SHOT 1: s01-hook
TECHNIQUE: talking
DURATION: 3
LINES: L1
CLAIMS: C1
CHARACTER: p4
FRAMING: medium close-up
IMAGE PROMPT
She sits by the window.
MOTION PROMPT
Calm head turn.

SHOT 2: s02-window
TECHNIQUE: still-motion
DURATION: 2
IMAGE PROMPT
Sunlit window. No people.
`;

const take = (over: Partial<Take>): Take => ({ takeId: "cand-1", kind: "scene", id: "x", file: "a.png", sha256: "h", version: 1, note: "", recipeId: "z-image-turbo-portrait", recipeFingerprint: "f", promptId: "p", seed: 1, experimental: false, sourceHash: null, at: "t", ...over });

describe("Director import into project.json", () => {
  useTempLibrary();

  it("dry run previews without writing; apply creates the project with brief, hooks, claims, lines and shots", async () => {
    const dry = await importDirector(null, PASTE, { dryRun: true, at: "2026-12-02T00:00:00Z" });
    expect(dry.ok).toBe(true);
    await expect(readProject("vd-test")).rejects.toThrow();
    const r = await importDirector(null, PASTE, { at: "2026-12-02T00:00:00Z" });
    expect(r.ok).toBe(true);
    const p = await readProject("vd-test");
    expect(p.brief.hook).toBe("Three");
    expect(p.brief.hookOptions).toEqual(["One", "Two", "Three"]);
    expect(p.brief.claims).toEqual([{ id: "C1", text: "UVB does not pass through glass.", source: "NIH ODS", verified: false, provenance: "proposed", note: "model-status:VERIFIED" }]);
    expect(p.script.lines).toEqual([{ id: "L1", speaker: null, narration: "Sunny window. Making any?", voiceDirection: "" }]);
    expect(p.shots.map((s) => [s.id, s.technique, s.durationS, s.refs.characterId])).toEqual([["s01-hook", "talking", 3, "p4"], ["s02-window", "still-motion", 2, null]]);
    expect(p.shots[0]!.claimIds).toEqual(["C1"]);
    expect(editedFields(p.shots[0]!)).toEqual([]);
    expect((await importDirector(null, PASTE)).doc.errors.join()).toMatch(/already exists/);
  });

  it("parse errors write nothing", async () => {
    const r = await importDirector(null, PASTE.replace("LINES: L1", "LINES: L2"));
    expect(r.ok).toBe(false);
    await expect(readProject("vd-test")).rejects.toThrow();
  });

  it("edited vs generated: edits show, reset per field, and survive a re-import; media is never dropped", async () => {
    await importDirector(null, PASTE);
    let p = await patchShot("vd-test", "s02-window", { imagePrompt: "My own prompt.", beat: "mine" });
    expect(editedFields(findShot(p, "s02-window")).sort()).toEqual(["beat", "imagePrompt"]);
    // Give the shot a generated candidate so we can check it survives.
    p = await writeProject({ ...p, shots: p.shots.map((s) => (s.id === "s02-window" ? { ...s, candidates: [take({ note: "My own prompt." })] } : s)) });

    const again = await importDirector("vd-test", PASTE.replace("Sunlit window. No people.", "Sunlit window v2.").replace("Calm head turn.", "Calm head turn, smile."));
    expect(again.ok).toBe(true);
    expect(again.summary!.shots.editsKept).toEqual({ "s02-window": ["beat", "imagePrompt"] });
    p = await readProject("vd-test");
    const w = findShot(p, "s02-window");
    expect(w.imagePrompt).toBe("My own prompt."); // owner edit kept
    expect(w.director!.fields.imagePrompt).toBe("Sunlit window v2."); // new Director baseline
    expect(w.beat).toBe("mine");
    expect(w.candidates).toHaveLength(1);
    expect(findShot(p, "s01-hook").motionPrompt).toBe("Calm head turn, smile."); // untouched field refreshed

    p = await patchShot("vd-test", "s02-window", { reset: ["imagePrompt"] });
    expect(findShot(p, "s02-window").imagePrompt).toBe("Sunlit window v2.");
    expect(editedFields(findShot(p, "s02-window"))).toEqual(["beat"]);
    await expect(patchShot("vd-test", "s02-window", { reset: ["recipe"] })).rejects.toThrow(/no Director value/);
  });

  it("shots missing from a re-import are kept at the end; script approval resets when lines change", async () => {
    await importDirector(null, PASTE);
    const r = await importDirector("vd-test", PASTE.replace(/SHOT 2[\s\S]*$/, "").replace("Sunny window. Making any?", "Sunny window. Any vitamin D?"));
    expect(r.ok).toBe(true);
    expect(r.summary!.shots.keptNotInPaste).toEqual(["s02-window"]);
    expect(r.summary!.scriptApprovalReset).toBe(true);
    expect((await readProject("vd-test")).shots.map((s) => s.id)).toEqual(["s01-hook", "s02-window"]);
  });
});

describe("stale media", () => {
  useTempLibrary();

  it("compares a candidate or take with what the shot would make now; older hashes never count as fresh (D13)", () => {
    const s = { imagePrompt: "she sleeps" };
    const current = keyframeSource({ prompt: "p", negative: "", recipe: "r", fingerprint: "f", inputs: {}, refs: [] });
    expect(candidateFreshness(s, take({ sourceHash: current }), current)).toBe("fresh");
    expect(candidateFreshness(s, take({ sourceHash: current }), keyframeSource({ prompt: "p2", negative: "", recipe: "r", fingerprint: "f", inputs: {}, refs: [] }))).toBe("stale");
    expect(candidateFreshness(s, take({ sourceHash: current }), null)).toBe("unknown");
    // a hash from before full source tracking: stale when its prompt text differs, else unknown (it cannot vouch for locks or references)
    expect(candidateFreshness(s, take({ sourceHash: "0123abcd", note: "old prompt" }), current)).toBe("stale");
    expect(candidateFreshness(s, take({ sourceHash: "0123abcd", note: "she sleeps" }), current)).toBe("unknown");
    // attached or owner-supplied images and text cards carry no hash
    expect(candidateFreshness(s, take({ recipeId: "text-card", note: "text card" }), current)).toBe("unknown");
    const clip = clipSource({ motion: "m", negative: "", technique: "talking", durationS: 3, movement: "natural", motionRecipe: null, start: "img1", audio: "aud1" });
    expect(takeFreshness(take({ sourceHash: clip }), clip)).toBe("fresh");
    expect(takeFreshness(take({ sourceHash: clip }), clipSource({ motion: "m", negative: "", technique: "talking", durationS: 3, movement: "natural", motionRecipe: null, start: "img2", audio: "aud1" }))).toBe("stale");
    expect(takeFreshness(take({ sourceHash: "legacy" }), clip)).toBe("unknown");
    expect(takeFreshness(take({ sourceHash: null }), clip)).toBe("unknown");
  });

  it("D1: the Director's cast, wardrobe, props, camera style and MUST lists reach the shot; a contradiction is reported at import", async () => {
    const paste = `${PASTE.replace("FRAMING: medium close-up", "FRAMING: medium close-up\nANGLE: frontal, from below\nWARDROBE: grey pyjamas\nPROPS: pill, mug\nCAMERA STYLE: tripod\nPOSE: lying on her side\nMUST NOT APPEAR: glasses; people")}`;
    const r = await importDirector(null, paste, { at: "2026-12-02T00:00:00Z" });
    expect(r.ok).toBe(true);
    const s1 = findShot(await readProject("vd-test"), "s01-hook");
    expect(s1.lock).toMatchObject({ wardrobe: "grey pyjamas", props: ["pill", "mug"], cameraStyle: "tripod", pose: "lying on her side", actor: null });
    expect(s1.camera).toMatchObject({ size: "medium close-up", angle: "frontal, from below" });
    expect(s1.continuity.mustNotAppear).toEqual(["glasses", "people"]);
    // CHARACTER p4 plus MUST NOT APPEAR people, and props the project does not have: shown now, never silently dropped
    expect(r.projectWarnings.join("\n")).toMatch(/s01-hook: MUST NOT APPEAR excludes people, but the actor lock is on \(p4\)/);
    expect(r.projectWarnings.join("\n")).toMatch(/s01-hook: Unknown props: pill, mug/);
    // a shot without CHARACTER has no actor and no props
    expect(findShot(await readProject("vd-test"), "s02-window").lock).toMatchObject({ actor: null, props: null });
  });

  it("a re-import replaces only the lock fields the paste names; CAMERA STYLE must be a known style", async () => {
    await importDirector(null, PASTE.replace("FRAMING: medium close-up", "FRAMING: medium close-up\nWARDROBE: denim shirt"), { at: "2026-12-02T00:00:00Z" });
    const p = await readProject("vd-test");
    await writeProject({ ...p, shots: p.shots.map((s) => (s.id === "s01-hook" ? { ...s, lock: { ...s.lock, lighting: "owner's warm lamp" } } : s)) });
    await importDirector("vd-test", PASTE.replace("FRAMING: medium close-up", "FRAMING: medium close-up\nPROPS: none"), { at: "2026-12-03T00:00:00Z" });
    expect(findShot(await readProject("vd-test"), "s01-hook").lock).toMatchObject({ wardrobe: "denim shirt", props: [], lighting: "owner's warm lamp" });
    const bad = await importDirector("vd-test", PASTE.replace("FRAMING: medium close-up", "FRAMING: medium close-up\nCAMERA STYLE: drone"), { dryRun: true });
    expect(bad.ok).toBe(false);
    expect(bad.doc.errors.join()).toMatch(/CAMERA STYLE must be/);
  });

  it("STORY SCENE blocks and the shot contract fields reach project.json; the scene's MASTER becomes the scene-master shot", async () => {
    const paste = `${PASTE}
STORY SCENE lot
TITLE: Parking lot
LOCATION: none
TIME: midday
LIGHTING: hard sun
PROPS: keys
CAST
- p4 | navy raincoat, white sneakers | walking in from frame left
BLOCKING
Two identical silver cars side by side.
MASTER: s02-window
`.replace("CHARACTER: p4", `CHARACTER: p4
STORY SCENE: lot
LINK: continuous
CLIP LENGTH: 5
START STATE
Action: hand on the door handle
Prop keys: in her right hand
END STATE
Expression: embarrassed smile
PERFORMANCE
A beat of disbelief.`).replace("TECHNIQUE: still-motion", `TECHNIQUE: still-motion
STORY SCENE: lot`);
    const r0 = await importDirector(null, PASTE, { at: "2026-12-02T00:00:00Z" });
    expect(r0.ok).toBe(true);
    const p0 = await readProject("vd-test");
    await writeProject({ ...p0, cast: [{ actorId: "p4", voiceId: null, role: "lead", character: { name: "", description: "" }, voiceLock: null }], continuity: { ...p0.continuity, props: [{ id: "keys", name: "Car keys", note: "", purpose: "", generic: true, sheetFile: null }] } });
    const r = await importDirector("vd-test", paste, { at: "2026-12-03T00:00:00Z" });
    expect(r.doc.errors).toEqual([]);
    expect(r.ok).toBe(true);
    const p = await readProject("vd-test");
    expect(p.cast.map((c) => c.actorId)).toEqual(["p4"]);
    expect(p.continuity.props.map((x) => x.id)).toEqual(["keys"]);
    expect(p.storyScenes).toEqual([expect.objectContaining({ id: "lot", order: 1, title: "Parking lot", locationId: null, timeOfDay: "midday", lighting: "hard sun", props: ["keys"], blocking: "Two identical silver cars side by side.", masterShotId: "s02-window", cast: [expect.objectContaining({ actorId: "p4", wardrobe: "navy raincoat, white sneakers", position: "walking in from frame left" })] })]);
    const s1 = findShot(p, "s01-hook");
    expect(s1).toMatchObject({ sceneId: "lot", link: "continuous", clipS: 5, performance: "A beat of disbelief.", state: { start: { action: "hand on the door handle", props: [{ id: "keys", where: "in her right hand" }] }, end: { expression: "embarrassed smile" } } });
    expect(findShot(p, "s02-window").role).toBe("scene-master");
    expect(r.summary!.storyScenes).toBe(1);
    // a re-import without STORY SCENE blocks or contract keys keeps them
    await importDirector("vd-test", PASTE, { at: "2026-12-04T00:00:00Z" });
    const again = await readProject("vd-test");
    expect(again.storyScenes.map((x) => x.id)).toEqual(["lot"]);
    expect(findShot(again, "s01-hook")).toMatchObject({ sceneId: "lot", link: "continuous", clipS: 5 });
  });

  it("keeps a wardrobe photo when the clothing text is unchanged, and accepts a new scene list without deleting kept shots", async () => {
    const scene = `${PASTE}
STORY SCENE lot
CAST
- p4 | navy raincoat, white sneakers | walking in from frame left
`.replace("CHARACTER: p4", "CHARACTER: p4\nSTORY SCENE: lot");
    await importDirector(null, scene, { at: "2026-12-02T00:00:00Z" });
    const p0 = await readProject("vd-test");
    await writeProject({
      ...p0,
      continuity: { ...p0.continuity, wardrobes: [{ id: "coat", actorId: "p4", description: "navy raincoat, white sneakers", refFile: "wardrobe/coat.png" }] },
      storyScenes: p0.storyScenes.map((s) => ({ ...s, cast: s.cast.map((c) => ({ ...c, wardrobeId: "coat" })) })),
    });
    const again = await importDirector("vd-test", scene, { at: "2026-12-03T00:00:00Z" });
    expect(again.ok, again.doc.errors.join(" ")).toBe(true);
    expect((await readProject("vd-test")).storyScenes[0]!.cast[0]).toMatchObject({ wardrobeId: "coat", wardrobe: "navy raincoat, white sneakers" });
    const changed = scene.replace("navy raincoat, white sneakers", "red jacket");
    const dropped = await importDirector("vd-test", changed, { at: "2026-12-04T00:00:00Z" });
    expect(dropped.ok, dropped.doc.errors.join(" ")).toBe(true);
    expect((await readProject("vd-test")).storyScenes[0]!.cast[0]!.wardrobeId).toBeNull();
    const next = `${PASTE.replace(/SHOT 2[\s\S]*$/, "").replace("CHARACTER: p4", "CHARACTER: p4\nSTORY SCENE: kitchen")}
STORY SCENE kitchen
TITLE: Kitchen
CAST
- p4 | red jacket | at the counter
`;
    const replanned = await importDirector("vd-test", next, { at: "2026-12-05T00:00:00Z" });
    expect(replanned.ok, replanned.doc.errors.join(" ")).toBe(true);
    const p = await readProject("vd-test");
    expect(p.storyScenes.map((s) => s.id)).toEqual(["kitchen"]);
    expect(p.shots.map((s) => s.id)).toContain("s02-window");
    expect(p.shots.find((s) => s.id === "s02-window")!.sceneId).toBeNull();
  });

  it("scene errors fail closed: a MASTER outside its scene, a shot naming an unknown scene, an unknown LINK", async () => {
    const base = `${PASTE}
STORY SCENE lot
MASTER: s02-window
`;
    const bad1 = await importDirector(null, base, { dryRun: true });
    expect(bad1.doc.errors.join()).toMatch(/MASTER s02-window must name STORY SCENE: lot/);
    const bad2 = await importDirector(null, `${PASTE}
STORY SCENE lot
`.replace("CHARACTER: p4", "CHARACTER: p4\nSTORY SCENE: home"), { dryRun: true });
    expect(bad2.doc.errors.join()).toMatch(/STORY SCENE home is not one of the paste's STORY SCENE blocks/);
    const bad3 = await importDirector(null, PASTE.replace("CHARACTER: p4", "CHARACTER: p4\nLINK: jump cut"), { dryRun: true });
    expect(bad3.doc.errors.join()).toMatch(/LINK must be one of/);
    // a shot naming a scene the project does not have (no STORY SCENE blocks in the paste) is refused at the plan check
    const bad4 = await importDirector(null, PASTE.replace("CHARACTER: p4", "CHARACTER: p4\nSTORY SCENE: lot"), { dryRun: true });
    expect(bad4.ok).toBe(false);
    expect(bad4.doc.errors.join()).toMatch(/Shot s01-hook names scene lot, which is not in the plan/);
  });

  it("keeps an approved topic and owner claim when a later paste tries to replace them", async () => {
    await importDirector(null, PASTE, { at: "2026-12-02T00:00:00Z" });
    const current = await readProject("vd-test");
    await writeProject({
      ...current,
      briefLocked: true,
      objective: "owner objective",
      brief: {
        ...current.brief,
        topic: "The approved topic",
        audience: "Shoppers",
        takeaway: "Compare the serving line",
        claims: [{ id: "C1", text: "UVB does not pass through glass.", source: "NIH ODS", verified: true, provenance: "owner", note: "approve by Owner" }],
      },
    });
    const again = PASTE.replace("ID: vd-test", "ID: vd-test\nTOPIC: A different topic\nAUDIENCE: Someone else\nTAKEAWAY: A different message\nOBJECTIVE: replaced").replace(
      "TEXT: UVB does not pass through glass.",
      "TEXT: A replacement claim the model marked verified.",
    );
    const r = await importDirector("vd-test", again);
    expect(r.ok, r.doc.errors.join(" ")).toBe(true);
    const p = await readProject("vd-test");
    expect(p.brief.topic).toBe("The approved topic");
    expect(p.brief.audience).toBe("Shoppers");
    expect(p.brief.takeaway).toBe("Compare the serving line");
    expect(p.objective).toBe("owner objective");
    expect(p.brief.claims.find((c) => c.id === "C1")).toMatchObject({ verified: true, provenance: "owner", text: "UVB does not pass through glass." });
    expect(p.brief.claims.some((c) => c.verified && c.provenance !== "owner")).toBe(false);
  });

  it("a paste is paced to format.maxCutS on import, including a dry run", async () => {
    const long = PASTE.replace("DURATION: 2", "DURATION: 8");
    const dry = await importDirector(null, long, { dryRun: true, at: "2026-12-07T00:00:00Z" });
    expect(dry.ok, dry.doc.errors.join(" ")).toBe(true);
    expect(dry.project!.shots.find((s) => s.id === "s02-window")!.durationS).toBe(3);
    expect(dry.project!.shots.find((s) => s.id === "s01-hook")!.durationS).toBe(3);
    expect(dry.project!.history.some((h) => h.event === "paced")).toBe(true);
    const r = await importDirector(null, long, { at: "2026-12-07T00:00:00Z" });
    expect(r.ok, r.doc.errors.join(" ")).toBe(true);
    const p = await readProject("vd-test");
    expect(p.shots.find((s) => s.id === "s02-window")!.durationS).toBe(3);
    expect(p.history.some((h) => h.event === "paced")).toBe(true);
  });
});
