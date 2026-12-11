/**
 * One supplemental tile from the approved master only. Same recipe as the
 * reference-set angles. The new file stays pending review. An existing current
 * file for this master is left in place.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { runWorkflow, uniqueUploadName, uploadUnique } from "@/lib/comfy/jobs";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { pendingApproval } from "@/lib/quality/approval";
import { loadRecipe } from "@/lib/recipes/load";
import { holdGpu } from "@/lib/projects/gpu-lock";
import { assertLicensed, assertModelFiles, assertQueueIdle, assertRecipeActive } from "@/lib/recipes/preflight";
import { patchWorkflow } from "@/lib/recipes/validate";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { currentVersion, emptyAngle } from "./angles";
import { ANGLE_RECIPE } from "./generate-angle";
import { PACK_NAMES, PACK_PIN, packPrompt, type PackName } from "./packs";
import type { Actor, AngleRecord, AngleVersion } from "./schema";
import { actorDir, readActor, writeActor } from "./store";

const TIMEOUT_MS = 10 * 60_000;

async function masterOf(actor: Actor): Promise<{ file: string; bytes: Buffer; sha: string }> {
  const file = actor.references.masterPortrait;
  if (!file) throw new StudioError("validation", `Actor ${actor.id} has no master portrait yet.`);
  const bytes = await readFile(path.join(actorDir(actor.id), file)).catch(() => null);
  if (!bytes) throw new StudioError("validation", `Actor ${actor.id}'s master portrait file is missing.`);
  return { file, bytes, sha: sha256(bytes) };
}

/** True when this tile already has a current file made from the current master. Approved or not, it is not regenerated. */
export async function packTileCurrent(actor: Actor, pack: PackName, id: string): Promise<boolean> {
  const cur = currentVersion(actor.packs?.[pack]?.[id]);
  if (!cur) return false;
  const master = await masterOf(actor);
  if (cur.masterSha256 !== master.sha) return false;
  const sha = await sha256FileOrMissing(path.join(actorDir(actor.id), cur.file));
  return sha !== "missing";
}

export async function addPackVersion(actorId: string, pack: PackName, id: string, image: { bytes: Buffer; ext: ".png" | ".jpg" }, meta: Partial<AngleVersion>, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(actorId);
  const master = await masterOf(actor);
  const packs = actor.packs ?? { expression: {}, performance: {}, interaction: {}, outfit: {}, detail: {} };
  const rec = packs[pack]?.[id] ?? emptyAngle();
  const version = (rec.versions.at(-1)?.version ?? 0) + 1;
  const file = `pack_${pack}_${id}_v${version}${image.ext}`;
  await writeBufferExclusive(path.join(actorDir(actor.id), file), image.bytes);
  const v: AngleVersion = { version, file, sha256: sha256(image.bytes), masterSha256: master.sha, outfitSha256: null, recipeId: null, recipeFingerprint: null, seed: null, promptId: null, prompt: "", at, ...meta };
  const retired = rec.versions.map((x) => (x.superseded ? x : { ...x, superseded: { at, reason: `replaced by v${version}` } }));
  const next: AngleRecord = { versions: [...retired, v], current: version, approval: pendingApproval() };
  return writeActor({
    ...actor,
    packs: { ...packs, [pack]: { ...packs[pack], [id]: next } },
    updatedAt: at,
    productionHistory: [...actor.productionHistory, { at, event: "pack_added", detail: `${pack}:${id} v${version} (${v.recipeId ?? "upload"})` }],
  });
}

export type PackRequest = { pack: PackName; id: string; dryRun?: boolean; seed?: number };

/** Generate one allowlisted tile. dryRun returns the graph and does not call ComfyUI. */
export async function generatePackTile(actorId: string, req: PackRequest) {
  if (!(PACK_NAMES as readonly string[]).includes(req.pack)) throw new StudioError("validation", `Unknown pack ${req.pack}.`);
  const prompt = packPrompt(req.pack, req.id);
  const actor = await readActor(actorId);
  const master = await masterOf(actor);
  const r = loadRecipe(ANGLE_RECIPE);
  assertRecipeActive(r.manifest);
  r.manifest.modelIds.forEach(assertLicensed);
  const seed = req.seed ?? Math.floor(Math.random() * 2 ** 32);
  const tag = `${actor.id}-${req.pack}-${req.id}-${Date.now().toString(36)}`;
  const filenamePrefix = `studio/actors/${actor.id}/${tag}`;
  if (req.dryRun) {
    const graph = patchWorkflow(r.workflow, r.manifest, { image: `dry-run/${master.file}`, prompt, seed, filenamePrefix });
    return { dryRun: true as const, actorId: actor.id, pack: req.pack, id: req.id, master: master.file, prompt, seed, pin: PACK_PIN, recipe: { id: r.manifest.id, fingerprint: r.manifest.fingerprint }, graph };
  }
  if (await packTileCurrent(actor, req.pack, req.id)) return { dryRun: false as const, skipped: true as const, actor, pack: req.pack, id: req.id };
  await assertModelFiles(r.manifest.requiredModels);
  const releaseGpuJob = holdGpu(`pack ${actor.id}/${req.pack}/${req.id}`);
  try {
    await assertQueueIdle();
    const up = await uploadUnique(master.bytes, uniqueUploadName(tag, "image", path.extname(master.file)), "studio/actors", "image/png");
    const run = await runWorkflow(patchWorkflow(r.workflow, r.manifest, { image: up.ref, prompt, seed, filenamePrefix }), { label: `pack ${actor.id} ${req.pack} ${req.id}`, outputNode: r.manifest.outputNode ?? "", filenamePrefix, timeoutMs: TIMEOUT_MS, clientTag: `studio-pack-${tag}`, record: { kind: "actor-pack", label: `Actor pack: ${actor.displayName} · ${req.pack} ${req.id}`, subject: { type: "actor", id: actor.id, detail: `${req.pack}:${req.id}` }, manifest: r.manifest } });
    const updated = await addPackVersion(actor.id, req.pack, req.id, { bytes: run.bytes, ext: ".png" }, { recipeId: r.manifest.id, recipeFingerprint: r.manifest.fingerprint, seed, promptId: run.promptId, prompt });
    return { dryRun: false as const, skipped: false as const, actor: updated, pack: req.pack, id: req.id };
  } finally { releaseGpuJob(); }
}
