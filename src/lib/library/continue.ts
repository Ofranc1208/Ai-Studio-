/**
 * Work that runs after the actor expression batch, on the same GPU lock.
 * Shared wardrobe boards, actor looks from those boards, and new location
 * masters. Approved location plates are not replaced. Nothing is approved.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { addPackVersion } from "@/lib/actors/generate-pack";
import { currentVersion } from "@/lib/actors/angles";
import { wardrobeIdsFor } from "@/lib/actors/packs";
import { COLLECTION, COLLECTION_IDS } from "@/lib/wardrobe/collection";
import { wardrobeVisual } from "@/lib/wardrobe/instruction";
import { lookState } from "@/lib/wardrobe/looks";
import { outfitDir, outfitFile, readOutfit } from "@/lib/wardrobe/store";
import type { Actor } from "@/lib/actors/schema";
import { actorDir, readActor } from "@/lib/actors/store";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import { sha256 } from "@/lib/media/hash";
import { loadRecipe } from "@/lib/recipes/load";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";

const TIMEOUT_MS = 10 * 60_000;
const BOARD_RECIPE = "z-image-turbo-portrait";
const LOOK_RECIPE = "qwen-image-edit-2511-multiref";

export const WARDROBE_BOARDS = COLLECTION_IDS;

const BOARD_PROMPT: Record<string, string> = Object.fromEntries(COLLECTION.map((item) => [item.id, item.prompt]));

const HOUSE = "A spacious white limewashed coastal house with pale oak floors, plaster walls, and large glass facing a calm blue sea. Bright midday sun, airy, photorealistic, no people, no text, no logos.";

/** New rooms only. Approved plates stay the current version of their own locations. */
export const LOCATION_MASTERS: { id: string; name: string; category: string; prompt: string }[] = [
  { id: "coastal-living", name: "Coastal living room", category: "Home", prompt: `${HOUSE} Wide view of the living room: a long low sofa in warm white linen, a pale oak table, and the sea through the glass.` },
  { id: "coastal-kitchen", name: "Coastal kitchen", category: "Home", prompt: `${HOUSE} The kitchen of that same house: a long stone island, open pale-oak shelves, and the same sea light through the same kind of glass.` },
  { id: "coastal-hall", name: "Coastal hall", category: "Home", prompt: `${HOUSE} The hallway that joins the living room and the kitchen: pale oak floor continuing, a plaster wall, and sea light at the far glass door.` },
  { id: "apartment-living", name: "Bright apartment living room", category: "Home", prompt: "Wide view of a bright contemporary city apartment living room, high ceilings, a large window over a quiet street, a low sofa, oak floor, white walls, midday sun, photorealistic, no people, no text, no logos." },
  { id: "mediterranean-terrace", name: "Mediterranean terrace", category: "Outdoor", prompt: "Wide view of a Mediterranean stone terrace on a bright afternoon, a shaded table, terracotta pots, olive trees, and a distant sea. Photorealistic, no people, no text, no logos." },
  { id: "countryside-living", name: "Countryside living room", category: "Home", prompt: "Wide view of a bright countryside living room, tall windows onto a green field, a linen sofa, a stone fireplace that is not lit, oak floor, midday sun, photorealistic, no people, no text, no logos." },
];

export function boardDir(id: string): string {
  const item = COLLECTION.find((row) => row.id === id);
  return item ? outfitDir(item.category, item.id) : path.join(managedLibraryRoot(), "wardrobe", id);
}

export function boardFile(id: string): string {
  return path.join(boardDir(id), "board_v1.png");
}

/** Recorded manner and role only. Appearance text is left out so ethnicity and the current clothes are not turned into a new outfit. */
export function lookNote(actor: Pick<Actor, "casting">): string {
  return [actor.casting.vibe, actor.casting.goodFor, actor.casting.profile.occupation]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(". ")
    .slice(0, 220);
}

export function lookPrompt(id: string, note = ""): string {
  const manner = note.trim() ? ` Their recorded manner and role: ${note.trim()}.` : "";
  return `Exactly one person. Image 1 is that person. Image 2 is one complete outfit, ${id}. Put those clothes on this person so they fit the body that is already there.${manner} Keep the same face, hairstyle, age, height, and body proportions. Do not lengthen, shorten, widen, or slim the body to match the clothes. Keep the plain light-grey studio background. Do not invent a different garment, a second outfit, a second person, logos, or readable text. No smoke, no extra shoes, no screens, and no objects that are not part of the clothing.`;
}

async function masterBytes(actorId: string): Promise<{ file: string; bytes: Buffer } | null> {
  const actor = await readActor(actorId);
  const file = actor.references.masterPortrait;
  if (!file) return null;
  const bytes = await readFile(path.join(actorDir(actorId), file)).catch(() => null);
  return bytes ? { file, bytes } : null;
}

/** One shared clothing board. A file that is already there is left alone. */
export async function generateWardrobeBoard(id: string, seed = 42001, dryRun = false) {
  const prompt = BOARD_PROMPT[id];
  if (!prompt) throw new Error(`Unknown wardrobe board ${id}.`);
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const filenamePrefix = `studio/wardrobe/${id}/board`;
  if (dryRun) {
    return { dryRun: true as const, id, seed, graph: patchWorkflow(r.workflow, r.manifest, { prompt, seed, width: 1024, height: 1024, filenamePrefix }) };
  }
  try {
    await readFile(boardFile(id));
    return { dryRun: false as const, skipped: true as const, id };
  } catch { /* not made yet */ }
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu(`pack board ${id}`);
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt, seed, width: 1024, height: 1024, filenamePrefix }), { label: `wardrobe ${id}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-wardrobe-${id}`, record: { kind: "other", label: `Wardrobe board: ${id}`, subject: { type: "wardrobe", id, detail: id }, manifest: r.manifest } });
    await mkdir(boardDir(id), { recursive: true });
    await writeBufferExclusive(boardFile(id), run.bytes);
    const sha = sha256(run.bytes);
    await writeFile(path.join(boardDir(id), "board_v1.json"), JSON.stringify({ id, file: "board_v1.png", sha256: sha, recipeId: r.manifest.id, seed, promptId: run.promptId, prompt, approval: { status: "pending_review", by: null, at: null } }, null, 2), { flag: "wx" });
    const outfit = await readOutfit(id);
    if (outfit && (outfit.file !== "board_v1.png" || outfit.sha256 !== sha)) {
      await writeJsonAtomic(path.join(boardDir(id), "outfit.json"), { ...outfit, file: "board_v1.png", sha256: sha });
    }
    return { dryRun: false as const, skipped: false as const, id };
  } finally { release(); }
}

/** A corrected board beside the earlier files. The outfit record points at the new file. Older boards stay on disk. */
export async function replaceWardrobeBoard(id: string, seed = 42002) {
  const prompt = BOARD_PROMPT[id];
  if (!prompt) throw new Error(`Unknown wardrobe board ${id}.`);
  const dir = boardDir(id);
  let version = 2;
  for (;;) {
    try {
      await readFile(path.join(dir, `board_v${version}.png`));
      version += 1;
    } catch {
      break;
    }
  }
  const file = `board_v${version}.png`;
  const next = path.join(dir, file);
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  await assertModelFiles(r.manifest.requiredModels);
  const filenamePrefix = `studio/wardrobe/${id}/board-v${version}`;
  const release = holdGpu(`pack board ${id} v${version}`);
  let bytes: Buffer;
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt, seed, width: 1024, height: 1024, filenamePrefix }), { label: `wardrobe ${id} v${version}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-wardrobe-${id}-v${version}`, record: { kind: "other", label: `Wardrobe board: ${id} v${version}`, subject: { type: "wardrobe", id, detail: id }, manifest: r.manifest } });
    bytes = run.bytes;
    await writeBufferExclusive(next, bytes);
    await writeFile(path.join(dir, `board_v${version}.json`), JSON.stringify({ id, file, sha256: sha256(bytes), recipeId: r.manifest.id, seed, promptId: run.promptId, prompt, approval: { status: "pending_review", by: null, at: null } }, null, 2), { flag: "wx" });
  } finally { release(); }
  const outfit = await readOutfit(id);
  if (!outfit) return { id, file };
  const sha = sha256(bytes);
  const outfitDirPath = outfitDir(outfit.category, outfit.id);
  const current = path.join(outfitDirPath, "outfit.json");
  const backup = path.join(outfitDirPath, "outfit_board_v1.json");
  await readFile(backup).catch(async () => writeFile(backup, await readFile(current)));
  await writeJsonAtomic(current, { ...outfit, file, sha256: sha, version: outfit.version + 1 });
  return { id, file, sha256: sha };
}

/** One actor wearing one outfit. Image 1 is the master. Image 2 and 3 are that outfit's reference. */
export async function generateActorLook(actorId: string, id: string, seed = 42011, dryRun = false, force = false) {
  const outfit = await readOutfit(id);
  if (!outfit && !WARDROBE_BOARDS.includes(id)) throw new Error(`Unknown wardrobe outfit ${id}.`);
  const actor = await readActor(actorId);
  const master = await masterBytes(actorId);
  if (!master) return { dryRun: false as const, skipped: true as const, actorId, id, reason: "no master" };
  const clothesPath = outfit ? outfitFile(outfit) : boardFile(id);
  const board = clothesPath ? await readFile(clothesPath).catch(() => null) : null;
  const outfitSha = board ? sha256(board) : null;
  const state = lookState(currentVersion(actor.packs?.outfit?.[id]), sha256(master.bytes), outfitSha);
  if (state === "current" || (state === "unpinned" && !force)) {
    return { dryRun: false as const, skipped: true as const, actorId, id, reason: state };
  }
  const prompt = lookPrompt(outfit?.name ?? id, [lookNote(actor), outfit ? wardrobeVisual(outfit) : "", outfit?.description ?? ""].filter(Boolean).join(". "));
  const r = loadRecipe(LOOK_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const filenamePrefix = `studio/actors/${actorId}/outfit-${id}`;
  if (dryRun) {
    return { dryRun: true as const, actorId, id, graph: patchWorkflow(r.workflow, r.manifest, { image: master.file, image2: `${id}.png`, image3: `${id}.png`, prompt, negative: "different person, extra people, logos, text, watermark", seed, filenamePrefix }) };
  }
  if (!board || !outfitSha) return { dryRun: false as const, skipped: true as const, actorId, id, reason: "no outfit reference" };
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu(`pack ${actorId}/outfit/${id}`);
  try {
    await assertQueueIdle();
    const tag = `${actorId}-${id}-${Date.now().toString(36)}`;
    const face = await uploadUnique(master.bytes, uniqueUploadName(tag, "image", ".png"), "studio/actors", "image/png");
    const clothes = await uploadUnique(board, uniqueUploadName(tag, "image2", ".png"), "studio/wardrobe", "image/png");
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { image: face.ref, image2: clothes.ref, image3: clothes.ref, prompt, negative: "different person, different face, changed body proportions, extra limbs, extra people, logos, text, watermark, smoke, tablet, screen, second pair of shoes", seed, filenamePrefix }), { label: `look ${actorId} ${id}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-look-${tag}`, record: { kind: "actor-pack", label: `Actor look: ${actor.displayName} · ${id}`, subject: { type: "actor", id: actorId, detail: `outfit:${id}` }, manifest: r.manifest } });
    await addPackVersion(actorId, "outfit", id, { bytes: run.bytes, ext: ".png" }, { recipeId: r.manifest.id, recipeFingerprint: r.manifest.fingerprint, seed, promptId: run.promptId, prompt, outfitSha256: outfitSha });
    return { dryRun: false as const, skipped: false as const, actorId, id };
  } finally { release(); }
}

export function looksFor(notes: string[]): string[] {
  return wardrobeIdsFor(notes).filter((id) => WARDROBE_BOARDS.includes(id));
}

/** A new master plate. Refuses to write into a location that already has a master file. */
export async function generateLocationMaster(spec: { id: string; name: string; category: string; prompt: string; lighting?: string; layoutNote?: string; goodFor?: string[]; watchOut?: string }, seed = 43001, dryRun = false) {
  const dir = path.join(managedLibraryRoot(), "scenes-bg", spec.id, "cinematic");
  const file = path.join(dir, `${spec.id}_master_wide_v1.png`);
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const filenamePrefix = `studio/scenes-bg/${spec.id}/master`;
  if (dryRun) return { dryRun: true as const, id: spec.id, graph: patchWorkflow(r.workflow, r.manifest, { prompt: spec.prompt, seed, width: 1088, height: 1920, filenamePrefix }) };
  const names = await readdir(dir).catch(() => [] as string[]);
  if (names.some((n) => n.includes("master_wide") && n.endsWith(".png"))) return { dryRun: false as const, skipped: true as const, id: spec.id };
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu(`pack location ${spec.id}`);
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt: spec.prompt, seed, width: 1088, height: 1920, filenamePrefix }), { label: `location ${spec.id}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-location-${spec.id}`, record: { kind: "scene-plate", label: `Location: ${spec.name}`, subject: { type: "location", id: spec.id, detail: "master_wide" }, manifest: r.manifest } });
    await mkdir(dir, { recursive: true });
    await writeBufferExclusive(file, run.bytes);
    const sidecar = { schema: "studio.scene-bg.v1", location: spec.id, angle: "master_wide", file: path.basename(file), version: 1, sha256: sha256(run.bytes), recipeId: r.manifest.id, seed, promptId: run.promptId, prompt: spec.prompt, approval: { status: "pending_review", by: null, at: null } };
    await writeFile(file.replace(/\.png$/, ".json"), JSON.stringify(sidecar, null, 2), { flag: "wx" });
    const profile = { schema: "studio.location.v1", id: spec.id, displayName: spec.name, category: spec.category, mood: "bright, spacious", goodFor: spec.goodFor ?? ["talking-head", "lifestyle"], bestFormats: ["UGC"], lighting: spec.lighting ?? "Bright midday sun through large glass.", layoutNote: spec.layoutNote ?? spec.prompt, palette: "white, pale oak, daylight", atmosphere: "clear air", tags: [spec.category.toLowerCase()], whyItWorks: "Kept as its own place so existing plates stay as they are.", brandFit: [], angleGuide: { master_wide: "The establishing view. One person can stand in the open floor." }, watchOut: spec.watchOut ?? "Pending review. Not approved.", elements: {}, updatedAt: new Date().toISOString() };
    await writeFile(path.join(dir, "..", "location.json"), JSON.stringify(profile, null, 2), { flag: "wx" });
    return { dryRun: false as const, skipped: false as const, id: spec.id };
  } finally { release(); }
}

/** A new version only when the current master was rejected. An approved plate is left as the current file. */
export async function regenerateRejectedMaster(id: string, prompt: string, seed = 43101, dryRun = false) {
  const dir = path.join(managedLibraryRoot(), "scenes-bg", id, "cinematic");
  const names = await readdir(dir).catch(() => [] as string[]);
  const versions = names.map((n) => /^(.+_master_wide)_v(\d+)\.png$/.exec(n)).filter((m): m is RegExpExecArray => Boolean(m));
  const latest = versions.sort((a, b) => Number(a[2]) - Number(b[2])).at(-1);
  if (!latest) return { dryRun: false as const, skipped: true as const, id, reason: "no master" };
  const side = JSON.parse(await readFile(path.join(dir, `${latest[1]}_v${latest[2]}.json`), "utf8")) as { approval?: { status?: string } };
  if (side.approval?.status !== "rejected") return { dryRun: false as const, skipped: true as const, id, reason: side.approval?.status ?? "unknown" };
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const next = Number(latest[2]) + 1;
  const filenamePrefix = `studio/scenes-bg/${id}/master-v${next}`;
  if (dryRun) return { dryRun: true as const, id, version: next, graph: patchWorkflow(r.workflow, r.manifest, { prompt, seed, width: 1088, height: 1920, filenamePrefix }) };
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu(`pack location ${id}`);
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt, seed, width: 1088, height: 1920, filenamePrefix }), { label: `location ${id} v${next}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-location-${id}-v${next}`, record: { kind: "scene-plate", label: `Location: ${id} master v${next}`, subject: { type: "location", id, detail: "master_wide" }, manifest: r.manifest } });
    const file = path.join(dir, `${latest[1]}_v${next}.png`);
    await writeBufferExclusive(file, run.bytes);
    await writeFile(file.replace(/\.png$/, ".json"), JSON.stringify({ schema: "studio.scene-bg.v1", location: id, angle: "master_wide", file: path.basename(file), version: next, sha256: sha256(run.bytes), recipeId: r.manifest.id, seed, promptId: run.promptId, prompt, approval: { status: "pending_review", by: null, at: null } }, null, 2), { flag: "wx" });
    return { dryRun: false as const, skipped: false as const, id, version: next };
  } finally { release(); }
}

/** One generic object, staged for review. It is not attached to a project and it does not set sheetFile. */
export async function generatePropReference(spec: { id: string; name: string; prompt: string }, seed = 44001, dryRun = false) {
  const dir = path.join(managedLibraryRoot(), "props", spec.id);
  const file = path.join(dir, "ref_v1.png");
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const filenamePrefix = `studio/props/${spec.id}/ref`;
  if (dryRun) return { dryRun: true as const, id: spec.id, graph: patchWorkflow(r.workflow, r.manifest, { prompt: spec.prompt, seed, width: 1024, height: 1024, filenamePrefix }) };
  try {
    await readFile(file);
    return { dryRun: false as const, skipped: true as const, id: spec.id };
  } catch { /* not made yet */ }
  await assertModelFiles(r.manifest.requiredModels);
  const release = holdGpu(`pack prop ${spec.id}`);
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt: spec.prompt, seed, width: 1024, height: 1024, filenamePrefix }), { label: `prop ${spec.id}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-prop-${spec.id}`, record: { kind: "other", label: `Prop reference: ${spec.name}`, subject: { type: "prop", id: spec.id, detail: spec.name }, manifest: r.manifest } });
    await mkdir(dir, { recursive: true });
    await writeBufferExclusive(file, run.bytes);
    await writeFile(path.join(dir, "prop.json"), JSON.stringify({ schema: "studio.prop-ref.v1", id: spec.id, name: spec.name, file: "ref_v1.png", sha256: sha256(run.bytes), recipeId: r.manifest.id, seed, promptId: run.promptId, prompt: spec.prompt, generic: true, hold: "", approval: { status: "pending_review", by: null, at: null } }, null, 2), { flag: "wx" });
    return { dryRun: false as const, skipped: false as const, id: spec.id };
  } finally { release(); }
}

/** A later still beside the first. The first file stays. sheetFile is not set. */
export async function replacePropReference(spec: { id: string; name: string; prompt: string; hold?: string }, seed = 44002) {
  const dir = path.join(managedLibraryRoot(), "props", spec.id);
  let version = 2;
  for (;;) {
    try {
      await readFile(path.join(dir, `ref_v${version}.png`));
      version += 1;
    } catch {
      break;
    }
  }
  const file = `ref_v${version}.png`;
  const r = loadRecipe(BOARD_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  await assertModelFiles(r.manifest.requiredModels);
  const filenamePrefix = `studio/props/${spec.id}/ref-v${version}`;
  const release = holdGpu(`pack prop ${spec.id} v${version}`);
  try {
    await assertQueueIdle();
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { prompt: spec.prompt, seed, width: 1024, height: 1024, filenamePrefix }), { label: `prop ${spec.id} v${version}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-prop-${spec.id}-v${version}`, record: { kind: "other", label: `Prop reference: ${spec.name} v${version}`, subject: { type: "prop", id: spec.id, detail: spec.name }, manifest: r.manifest } });
    await writeBufferExclusive(path.join(dir, file), run.bytes);
    const current = JSON.parse(await readFile(path.join(dir, "prop.json"), "utf8")) as Record<string, unknown>;
    await writeJsonAtomic(path.join(dir, "prop.json"), { ...current, file, sha256: sha256(run.bytes), seed, promptId: run.promptId, prompt: spec.prompt, hold: spec.hold ?? current.hold ?? "", approval: { status: "pending_review", by: null, at: null } });
    return { id: spec.id, file };
  } finally { release(); }
}
