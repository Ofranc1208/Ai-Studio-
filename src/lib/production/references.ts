/**
 * Dynamic reference selection. Three distinct lists:
 *  1. available  - what the libraries hold for this shot (candidates), each with why it is relevant;
 *  2. selected   - what the production layer planned (shot.references) or, when it planned nothing,
 *                  the engine's default for the shot's needs;
 *  3. assigned   - what the active recipe can really take: its slots, in order, each with its role
 *                  (capabilities.ts reads them from the graph). The rest is dropped with a reason.
 * Rules: nothing unrelated goes in (only the shot's own cast, props and resolved wardrobe); the
 * approved master portrait and scene master are reused as anchors instead of chaining shot to shot
 * (a previous-shot reference is used only when planned, and never from a shot that was itself made
 * from a previous shot); more references are not assumed to be better.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { anglePreference } from "@/lib/actors/reference-angles";
import { angleStatus, currentVersion } from "@/lib/actors/angles";
import { ANGLE_LABEL, type Actor, type Angle } from "@/lib/actors/schema";
import { actorDir } from "@/lib/actors/store";
import { plateFile, type Location } from "@/lib/locations/store";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { resolveRef, startImageApproved } from "@/lib/projects/refs";
import type { Project, Shot } from "@/lib/projects/schema";
import { projectFile } from "@/lib/projects/store";
import type { ImageSlot, RecipeCapabilities } from "./capabilities";
import type { PlannedReference, ReferenceSource } from "./contract";
import { previousShot, sceneOf, type ResolvedShot } from "./resolve";

/** One reference the libraries can offer for this shot. */
export type Candidate = {
  source: ReferenceSource | "recipe-input";
  id: string;
  label: string;
  /** Absolute file path and its hash (the hash goes into the source hash: a changed file makes media stale). */
  path: string;
  sha256: string;
  why: string;
  /** May this one set the canvas (start latent and composition)? */
  canvasOk: boolean;
};

export type AssignedSlot = ImageSlot & {
  source: Candidate["source"] | "repeat";
  id: string;
  label: string;
  path: string;
  sha256: string;
  why: string;
};

export type ReferencePlan = {
  recipeId: string;
  /** Did the production layer plan these (true), or is this the engine default (false)? */
  planned: boolean;
  available: Candidate[];
  slots: AssignedSlot[];
  dropped: Array<{ source: string; id: string; why: string }>;
};

const key = (c: Pick<Candidate, "source" | "id">) => `${c.source}:${c.id}`;

/** The engine's default selection, from the shot's needs (used when the plan names no references). */
export function defaultSelection(r: ResolvedShot, available: Candidate[]): PlannedReference[] {
  const has = (source: ReferenceSource, id = "") => available.some((c) => c.source === source && (!id || c.id === id));
  const lead = r.cast.find((c) => c.lead);
  const out: PlannedReference[] = [];
  if (lead && r.actorLock && has("actor-master", lead.actorId)) out.push({ source: "actor-master", id: lead.actorId, why: "identity of the locked actor" });
  if (has("scene-master")) out.push({ source: "scene-master", id: "", why: "the approved image that establishes this scene" });
  // a person-free shot in a library location starts from the set's plate
  if (!lead && has("location-plate")) out.push({ source: "location-plate", id: available.find((c) => c.source === "location-plate")!.id, why: "the location's approved plate" });
  for (const p of r.props) if (has("prop", p.id)) { out.push({ source: "prop", id: p.id, why: `shape and colour of the ${p.name} this shot shows` }); break; }
  if (lead?.wardrobeItem && has("wardrobe", lead.wardrobeItem.id)) out.push({ source: "wardrobe", id: lead.wardrobeItem.id, why: "the wardrobe this scene dresses them in" });
  for (const c of available.filter((x) => x.source === "actor-angle")) out.push({ source: "actor-angle", id: c.id, why: c.why });
  for (const c of r.cast.filter((x) => !x.lead)) if (has("actor-master", c.actorId)) out.push({ source: "actor-master", id: c.actorId, why: `identity of ${c.name}, also in frame` });
  return out;
}

/**
 * Assign a selection to the recipe's slots. The canvas slot takes the first selected reference
 * allowed to set the composition; the rest fill the other slots in order. Slots left empty in a
 * graph that needs every image repeat image 1, the anchor (recorded as a repeat), so an extra
 * reference such as a prop photo never gets double weight.
 */
export function assignSlots(caps: Pick<RecipeCapabilities, "imageSlots">, selection: PlannedReference[], available: Candidate[]): { slots: AssignedSlot[]; dropped: ReferencePlan["dropped"] } {
  const dropped: ReferencePlan["dropped"] = [];
  const picked: Candidate[] = [];
  for (const want of selection) {
    const c = available.find((x) => x.source === want.source && (!want.id || x.id === want.id));
    if (!c) { dropped.push({ source: want.source, id: want.id, why: "not available for this shot (not in its cast, props, wardrobe or scene, or not approved)" }); continue; }
    if (picked.some((x) => key(x) === key(c))) continue;
    picked.push({ ...c, why: want.why || c.why });
  }
  if (!caps.imageSlots.length) {
    for (const c of picked) dropped.push({ source: c.source, id: c.id, why: "the recipe takes no reference images" });
    return { slots: [], dropped };
  }
  // Walk the recipe's slots, not the candidate list. Using the candidate index as
  // the slot index left image1 empty (and then filled it twice into image2) when
  // an earlier candidate could not set the canvas.
  const pool = [...picked];
  const slots: AssignedSlot[] = [];
  const full = `no free slot (the recipe takes ${caps.imageSlots.length} image${caps.imageSlots.length > 1 ? "s" : ""})`;
  for (const slot of caps.imageSlots) {
    const preferCanvas = slot.role === "canvas" ? pool.findIndex((c) => c.canvasOk) : -1;
    const idx = preferCanvas >= 0 ? preferCanvas : 0;
    const c = pool[idx];
    if (!c) {
      if (!slots.length) break;
      const anchor = slots[0]!;
      slots.push({ ...slot, source: "repeat", id: anchor.key, label: `${anchor.label} (repeat)`, path: anchor.path, sha256: anchor.sha256, why: `the graph needs every image slot; repeats ${anchor.key}` });
      continue;
    }
    pool.splice(idx, 1);
    slots.push({ ...slot, source: c.source, id: c.id, label: c.label, path: c.path, sha256: c.sha256, why: c.why });
  }
  for (const c of pool) dropped.push({ source: c.source, id: c.id, why: full });
  return { slots, dropped };
}

const SLOT_ROLE: Record<AssignedSlot["role"], string> = { canvas: "sets the canvas and composition", "first-frame": "first frame of the clip", reference: "conditioning only" };

/** What each image slot carried and did, for the generation record ("How this was made" reads it back as recorded). */
function imageSlotNumber(key: string): number {
  if (key === "image") return 1;
  const n = Number(/^image(\d+)$/.exec(key)?.[1] ?? 0);
  return n;
}

export function slotRoleLabels(slots: AssignedSlot[]): Record<string, string> {
  return Object.fromEntries(slots.map((s) => {
    const n = imageSlotNumber(s.key);
    return [s.key, `Image ${n || s.key} (${SLOT_ROLE[s.role]}): ${s.source === "repeat" ? `repeat of ${s.id}; the graph needs every slot filled` : `${s.label}: ${s.why}`}`];
  }));
}

export type ReferenceDeps = { actors: Actor[]; locations: Location[] };

async function fileCandidate(source: Candidate["source"], id: string, label: string, full: string, why: string, canvasOk: boolean): Promise<Candidate | null> {
  const sha = await sha256FileOrMissing(full);
  return sha === "missing" ? null : { source, id, label, path: full, sha256: sha, why, canvasOk };
}

/** What the libraries hold for this shot. Only the shot's own cast, props, resolved wardrobe, set and scene. */
export async function availableReferences(p: Project, shot: Shot, r: ResolvedShot, deps: ReferenceDeps): Promise<Candidate[]> {
  const out: Candidate[] = [];
  const push = (c: Candidate | null) => { if (c) out.push(c); };
  for (const c of r.cast) {
    const a = deps.actors.find((x) => x.id === c.actorId);
    const file = a?.references.masterPortrait;
    if (!a || !file || a.approval.status !== "approved") continue;
    try {
      const bytes = await readFile(path.join(actorDir(a.id), file));
      out.push({ source: "actor-master", id: a.id, label: `${a.displayName} master portrait`, path: path.join(actorDir(a.id), file), sha256: sha256(bytes), why: c.lead ? "approved master portrait of the locked actor" : `approved master portrait of ${a.displayName}`, canvasOk: c.lead && shot.refs.characterId === a.id });
    } catch { /* missing file: not available */ }
    if (!c.lead) continue;
    for (const angle of anglePreference(shot.camera)) {
      const st = await angleStatus(a, angle);
      const cur = currentVersion(a.angles[angle as Angle]);
      if (st.state !== "approved" || !cur) continue;
      push(await fileCandidate("actor-angle", angle, `${a.displayName} ${ANGLE_LABEL[angle as Angle]} v${cur.version}`, path.join(actorDir(a.id), cur.file), `approved ${ANGLE_LABEL[angle as Angle]} angle, closest to the shot's camera (${[shot.camera.size, shot.camera.angle].filter(Boolean).join(", ") || "not set"})`, false));
    }
    if (c.wardrobeItem?.refFile) push(await fileCandidate("wardrobe", c.wardrobeItem.id, `wardrobe ${c.wardrobeItem.id}`, projectFile(p.id, c.wardrobeItem.refFile), `clothing reference: ${c.wardrobeItem.description}`, false));
  }
  for (const pr of r.props) if (pr.sheetFile) push(await fileCandidate("prop", pr.id, `${pr.name} reference`, projectFile(p.id, pr.sheetFile), `the ${pr.name} in this shot (shape and colour; size follows the words)`, false));
  if (r.location) {
    const lib = deps.locations.find((l) => l.profile.id === r.location!.id);
    const approved = lib?.plates.filter((x) => x.status === "approved") ?? [];
    const plate = approved.find((x) => x.angle === r.location!.plateAngle) ?? approved.find((x) => x.angle === "master_wide") ?? approved[0];
    if (plate) push(await fileCandidate("location-plate", plate.angle, `${r.location.name} plate (${plate.angle} v${plate.version})`, plateFile(r.location.id, plate.file), `approved plate of ${r.location.name}${plate.angle === r.location.plateAngle ? " matching the camera" : ""}`, true));
  }
  const scene = sceneOf(p, shot);
  if (scene?.masterShotId && scene.masterShotId !== shot.id) {
    const m = p.shots.find((x) => x.id === scene.masterShotId);
    if (m?.startImage && (await startImageApproved(p, m))) {
      const ref = await resolveRef(p.id, m.startImage).catch(() => null);
      if (ref?.isImage) out.push({ source: "scene-master", id: m.id, label: `scene master (${m.id})`, path: ref.path, sha256: ref.sha256, why: `approved master of scene ${scene.id}: set, light, wardrobe and props as established`, canvasOk: true });
    }
  }
  const prev = previousShot(p, shot);
  const chained = (s: Shot) => s.candidates[s.candidates.length - 1]?.references?.some((x) => x.source === "previous-shot") ?? false;
  if (prev && (prev.sceneId ?? null) === (shot.sceneId ?? null) && prev.startImage && !chained(prev) && (await startImageApproved(p, prev))) {
    const ref = await resolveRef(p.id, prev.startImage).catch(() => null);
    if (ref?.isImage) out.push({ source: "previous-shot", id: prev.id, label: `previous shot (${prev.id})`, path: ref.path, sha256: ref.sha256, why: `approved image of the previous shot ${prev.id} in this scene`, canvasOk: true });
  }
  // a recipe's own image input (an approved still this shot edits) when there is no actor master
  const own = shot.recipe?.inputs.image;
  if (own && typeof own === "object" && typeof (own as { $file?: unknown }).$file === "string" && !out.some((c) => c.source === "actor-master" && c.canvasOk)) {
    const file = (own as { $file: string }).$file;
    // kept even when the file is missing, so the plan shows it (the real run then refuses at upload)
    const full = projectFile(p.id, file);
    out.push({ source: "recipe-input", id: "image", label: file, path: full, sha256: await sha256FileOrMissing(full), why: "the image this shot's recipe edits", canvasOk: true });
  }
  return out;
}

/** The full plan for one shot on one recipe. */
export function planReferences(r: ResolvedShot, planned: PlannedReference[] | null, available: Candidate[], caps: RecipeCapabilities): ReferencePlan {
  const selection = planned ?? defaultSelection(r, available);
  const withOwn = available.some((c) => c.source === "recipe-input") && !selection.some((x) => x.source === "actor-master") ? [{ source: "recipe-input" as never, id: "image", why: "the image this shot's recipe edits" }, ...selection] : selection;
  const { slots, dropped } = assignSlots(caps, withOwn, available);
  return { recipeId: caps.recipeId, planned: planned !== null, available, slots, dropped };
}
