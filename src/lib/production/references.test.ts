import { describe, expect, it } from "vitest";
import { recipeCapabilities } from "./capabilities";
import { assignSlots, defaultSelection, slotRoleLabels, type Candidate } from "./references";
import type { ResolvedShot } from "./resolve";

const cand = (source: Candidate["source"], id: string, canvasOk = false): Candidate => ({ source, id, label: `${source} ${id}`, path: `/f/${id}.png`, sha256: `h-${id}`, why: `${source} ${id}`, canvasOk });
const resolved = (o: Partial<ResolvedShot> = {}): ResolvedShot => ({
  cast: [{ actorId: "ana", name: "Ana", identity: "", lead: true, wardrobe: { value: "", from: "none" }, wardrobeItem: null, appearance: "", position: "" }],
  props: [], actorLock: true, ...o,
}) as ResolvedShot;
const multi = recipeCapabilities("qwen-image-edit-2511-multiref");
const single = recipeCapabilities("qwen-image-edit-2511-reference");

describe("dynamic reference selection: available, selected, assigned", () => {
  it("default: identity first, then the scene master, the shot's prop, its wardrobe photo, then angles", () => {
    const available = [cand("actor-angle", "profile"), cand("prop", "keys"), cand("scene-master", "s0", true), cand("actor-master", "ana", true), cand("wardrobe", "rain")];
    const r = resolved({ props: [{ id: "keys", name: "Car keys", note: "", sheetFile: "k.png", start: "", end: "" }], cast: [{ ...resolved().cast[0]!, wardrobeItem: { id: "rain", actorId: "ana", description: "raincoat", refFile: "r.png" } }] });
    expect(defaultSelection(r, available).map((x) => x.source)).toEqual(["actor-master", "scene-master", "prop", "wardrobe", "actor-angle"]);
    const { slots, dropped } = assignSlots(multi, defaultSelection(r, available), available);
    expect(slots.map((s) => `${s.key}:${s.source}`)).toEqual(["image:actor-master", "image2:scene-master", "image3:prop"]);
    // more references are not crammed in: the rest are dropped with the reason
    expect(dropped.map((d) => d.source)).toEqual(["wardrobe", "actor-angle"]);
    expect(dropped[0]!.why).toMatch(/no free slot \(the recipe takes 3 images\)/);
  });

  it("never adds what the shot does not name; a planned reference that is not available is dropped, not substituted", () => {
    const available = [cand("actor-master", "ana", true)];
    const { slots, dropped } = assignSlots(multi, [{ source: "actor-master", id: "ana", why: "" }, { source: "prop", id: "pill", why: "planned" }, { source: "actor-master", id: "ben", why: "planned" }], available);
    expect(slots.map((s) => s.source)).toEqual(["actor-master", "repeat", "repeat"]);
    expect(slots[1]!.id).toBe("image");
    expect(dropped.map((d) => `${d.source}:${d.id}`)).toEqual(["prop:pill", "actor-master:ben"]);
  });

  it("the canvas slot takes a reference allowed to set the composition; a person-free shot builds on the set", () => {
    const available = [cand("prop", "car"), cand("location-plate", "master_wide", true)];
    const r = resolved({ cast: [], actorLock: false, props: [{ id: "car", name: "Car", note: "", sheetFile: "c.png", start: "", end: "" }] });
    const sel = defaultSelection(r, available);
    expect(sel.map((x) => x.source)).toEqual(["location-plate", "prop"]);
    expect(assignSlots(multi, [...sel].reverse(), available).slots.map((s) => `${s.key}:${s.source}`)).toEqual(["image:location-plate", "image2:prop", "image3:repeat"]);
  });

  it("a non-canvas pick cannot leave image1 empty or assign image2 twice", () => {
    const available = [cand("prop", "cup"), cand("actor-angle", "profile"), cand("wardrobe", "coat")];
    const { slots } = assignSlots(multi, [
      { source: "prop", id: "cup", why: "the cup" },
      { source: "actor-angle", id: "profile", why: "the angle" },
      { source: "wardrobe", id: "coat", why: "the coat" },
    ], available);
    expect(slots.map((s) => s.key)).toEqual(["image", "image2", "image3"]);
    expect(new Set(slots.map((s) => s.key)).size).toBe(3);
    expect(slots[0]).toMatchObject({ source: "prop", id: "cup", path: "/f/cup.png" });
    expect(slots.filter((s) => s.key === "image2")).toHaveLength(1);
    expect(slots.every((s) => s.path.startsWith("/f/") && s.sha256.startsWith("h-"))).toBe(true);
  });

  it("slot role labels say what each slot held and did (recorded with the submitted graph)", () => {
    const available = [cand("actor-master", "ana", true), cand("scene-master", "s0", true)];
    const { slots } = assignSlots(multi, defaultSelection(resolved(), available), available);
    expect(slotRoleLabels(slots)).toEqual({
      image: "Image 1 (sets the canvas and composition): actor-master ana: identity of the locked actor",
      image2: "Image 2 (conditioning only): scene-master s0: the approved image that establishes this scene",
      image3: "Image 3 (conditioning only): repeat of image; the graph needs every slot filled",
    });
  });

  it("a recipe without image inputs takes none, and says so; a one-slot recipe keeps only the anchor", () => {
    const available = [cand("actor-master", "ana", true), cand("actor-angle", "front")];
    const z = assignSlots(recipeCapabilities("z-image-turbo-portrait"), defaultSelection(resolved(), available), available);
    expect(z.slots).toEqual([]);
    expect(z.dropped.every((d) => d.why === "the recipe takes no reference images")).toBe(true);
    expect(assignSlots(single, defaultSelection(resolved(), available), available).slots.map((s) => s.source)).toEqual(["actor-master"]);
  });
});
