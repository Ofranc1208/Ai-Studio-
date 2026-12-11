import { describe, expect, it } from "vitest";
import { recipeCapabilities } from "./capabilities";
import { assignSlots, defaultSelection, planReferences, slotRoleLabels, type Candidate } from "./references";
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
    const available = [cand("actor-angle", "ana:profile"), cand("prop", "keys"), cand("scene-master", "s0", true), cand("actor-master", "ana", true), cand("wardrobe", "rain")];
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
    const available = [cand("prop", "cup"), cand("actor-angle", "ana:profile"), cand("wardrobe", "coat")];
    const { slots } = assignSlots(multi, [
      { source: "prop", id: "cup", why: "the cup" },
      { source: "actor-angle", id: "ana:profile", why: "the angle" },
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
    const available = [cand("actor-master", "ana", true), cand("actor-angle", "ana:front")];
    const z = assignSlots(recipeCapabilities("z-image-turbo-portrait"), defaultSelection(resolved(), available), available);
    expect(z.slots).toEqual([]);
    expect(z.dropped.every((d) => d.why === "the recipe takes no reference images")).toBe(true);
    expect(assignSlots(single, defaultSelection(resolved(), available), available).slots.map((s) => s.source)).toEqual(["actor-master"]);
  });

  it("a close shot of a person does not add a location plate", () => {
    const available = [cand("location-plate", "master_wide", true), cand("actor-master", "ana", true), cand("actor-angle", "ana:front")];
    expect(defaultSelection(resolved(), available).map((x) => x.source)).toEqual(["actor-master", "actor-angle"]);
  });

  it("a wide shot of a person puts the location plate ahead of angles, and it takes a free slot", () => {
    const available = [cand("actor-angle", "ana:fullBody"), cand("location-plate", "master_wide", true), cand("actor-master", "ana", true)];
    const r = resolved({ camera: { size: "wide", angle: "", move: "", style: "" } });
    expect(defaultSelection(r, available).map((x) => `${x.source}:${x.id || ""}`)).toEqual(["actor-master:ana", "location-plate:master_wide", "actor-angle:ana:fullBody"]);
    const plan = planReferences(r, null, available, multi);
    expect(plan.slots.map((s) => `${s.key}:${s.source}:${s.id}`)).toEqual(["image:actor-master:ana", "image2:location-plate:master_wide", "image3:actor-angle:ana:fullBody"]);
    expect(plan.conflict).toEqual([]);
  });

  it("an explicit tile is slot 2, the master stays slot 1, and expression words do not override the id", () => {
    const available = [cand("actor-master", "ana", true), cand("actor-pack", "ana:expression:gentle-smile"), cand("actor-pack", "ana:expression:serious"), cand("actor-angle", "ana:front")];
    const plan = planReferences(resolved(), null, available, multi, { supplement: { pack: "expression", id: "gentle-smile" }, expression: "she looks serious" });
    expect(plan.slots.map((s) => `${s.key}:${s.source}:${s.id}`)).toEqual(["image:actor-master:ana", "image2:actor-pack:ana:expression:gentle-smile", "image3:actor-angle:ana:front"]);
    expect(plan.conflict).toEqual([]);
  });

  it("ambiguous or contradictory expression words select no tile", () => {
    const available = [cand("actor-master", "ana", true), cand("actor-pack", "ana:expression:serious"), cand("actor-pack", "ana:expression:gentle-smile"), cand("actor-pack", "ana:expression:broad-smile")];
    const smile = planReferences(resolved(), null, available, multi, { supplement: { pack: "expression", id: "" }, expression: "a serious smile" });
    expect(smile.slots.every((s) => s.source !== "actor-pack")).toBe(true);
    expect(smile.conflict.join(" ")).toMatch(/name the tile/);
    const both = planReferences(resolved(), null, available, multi, { supplement: { pack: "expression", id: "" }, expression: "a broad smile, then serious" });
    expect(both.slots.every((s) => s.source !== "actor-pack")).toBe(true);
    expect(both.conflict.join(" ")).toMatch(/broad-smile and serious/);
  });

  it("an unapproved explicit id is a conflict and is not replaced by another tile", () => {
    const available = [cand("actor-master", "ana", true), cand("actor-pack", "ana:expression:serious")];
    const plan = planReferences(resolved(), null, available, multi, { supplement: { pack: "expression", id: "gentle-smile" } });
    expect(plan.slots.map((s) => s.source)).toEqual(["actor-master", "repeat", "repeat"]);
    expect(plan.conflict).toEqual(["required ana:expression:gentle-smile is not an approved tile"]);
  });

  it("performance and interaction packs need an explicit id", () => {
    const plan = planReferences(resolved(), null, [cand("actor-master", "ana", true)], multi, { supplement: { pack: "performance", id: "  " } });
    expect(plan.conflict).toEqual(["performance needs an explicit tile id"]);
    expect(plan.slots.some((s) => s.source === "actor-pack")).toBe(false);
  });

  it("master, a required tile, a product and a wide-shot set do not fit three slots", () => {
    const available = [cand("actor-master", "ana", true), cand("actor-pack", "ana:expression:gentle-smile"), cand("prop", "bottle"), cand("location-plate", "master_wide", true)];
    const r = resolved({
      camera: { size: "wide", angle: "", move: "", style: "" },
      props: [{ id: "bottle", name: "Bottle", note: "", sheetFile: "b.png", start: "", end: "" }],
    });
    const plan = planReferences(r, null, available, multi, { supplement: { pack: "expression", id: "gentle-smile" } });
    expect(plan.slots[0]).toMatchObject({ source: "actor-master", id: "ana" });
    expect(plan.conflict).toEqual(["4 required references (actor master, ana:expression:gentle-smile, product, location) do not fit in 3 image slots"]);
  });

  it("a shot that asks for no supplemental tile keeps the previous default", () => {
    const available = [cand("actor-angle", "ana:profile"), cand("prop", "keys"), cand("scene-master", "s0", true), cand("actor-master", "ana", true)];
    const r = resolved({ props: [{ id: "keys", name: "Car keys", note: "", sheetFile: "k.png", start: "", end: "" }] });
    const plan = planReferences(r, null, available, multi);
    expect(plan.slots.map((s) => s.source)).toEqual(["actor-master", "scene-master", "prop"]);
    expect(plan.conflict).toEqual([]);
  });

  it("every person in frame keeps their own master; a supporting actor's still is never taken for the lead's", () => {
    const two = resolved({ cast: [resolved().cast[0]!, { ...resolved().cast[0]!, actorId: "ben", name: "Ben", lead: false }] });
    const available = [cand("actor-master", "ana", true), cand("actor-master", "ben"), cand("actor-angle", "ana:front"), cand("actor-angle", "ben:front"), cand("actor-pack", "ben:expression:gentle-smile")];
    expect(defaultSelection(two, available).map((x) => `${x.source}:${x.id}`)).toEqual(["actor-master:ana", "actor-master:ben", "actor-angle:ana:front"]);
    const plan = planReferences(two, null, available, multi, { supplement: { pack: "expression", id: "gentle-smile" } });
    // Ben has that smile approved, Ana does not: the request is for the lead, so it is a conflict, not Ben's picture
    expect(plan.conflict).toEqual(["required ana:expression:gentle-smile is not an approved tile"]);
    expect(plan.slots.some((s) => s.id === "ben:expression:gentle-smile")).toBe(false);
  });

  it("a person in frame whose master does not fit is a conflict, not a silent drop", () => {
    const two = resolved({ cast: [resolved().cast[0]!, { ...resolved().cast[0]!, actorId: "ben", name: "Ben", lead: false }] });
    const available = [cand("actor-master", "ana", true), cand("actor-master", "ben")];
    const plan = planReferences(two, null, available, single);
    expect(plan.slots.map((s) => s.id)).toEqual(["ana"]);
    expect(plan.conflict).toEqual(["Ben is in frame but the master does not fit in 1 image slot; use a recipe with more slots or frame fewer people"]);
    expect(planReferences(two, null, available, multi).conflict).toEqual([]);
  });
});
