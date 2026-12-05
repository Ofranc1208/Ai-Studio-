/**
 * Scene registration and independent regeneration. A scene's images are
 * versioned (scene_v1.png, scene_v2.png, ...) and never overwritten; replacing
 * the image of one scene resets only that scene's approval. Downstream clips
 * and productions that pinned the old image become invalid automatically.
 */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { readActor, actorDir } from "@/lib/actors/store";
import { sha256, sha256FileOrMissing } from "@/lib/media/hash";
import { IMAGE_EXTENSIONS, readImageSize } from "@/lib/media/image";
import { decide, pendingApproval } from "@/lib/quality/approval";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSafeId } from "@/lib/storage/paths";
import { CreateSceneFields, UpdateSceneFields, type CreateSceneInput, type Scene, type SceneGeneration } from "./schema";
import { readScene, sceneExists, sceneFile, writeScene } from "./store";

type ImageUpload = { bytes: Buffer; name: string; workflow?: unknown };

function imageExt(name: string): string {
  const ext = path.extname(name).toLowerCase();
  if (!(IMAGE_EXTENSIONS as readonly string[]).includes(ext)) throw new StudioError("validation", `Scene images must be ${IMAGE_EXTENSIONS.join(", ")}.`);
  return ext;
}

/** Snapshot of the master portrait a scene version is made against (talking scenes only). */
async function actorRefFor(actorId: string | null, kind: Scene["kind"]): Promise<Scene["actorRef"]> {
  if (!actorId) {
    if (kind === "talking") throw new StudioError("validation", "Talking scenes need an actor.");
    return null;
  }
  const actor = await readActor(actorId);
  const file = actor.references.masterPortrait;
  if (!file) throw new StudioError("validation", `Actor ${actorId} has no master portrait.`);
  const hash = await sha256FileOrMissing(path.join(actorDir(actorId), file));
  if (hash === "missing") throw new StudioError("validation", `Actor ${actorId} master portrait file is missing.`);
  return { file, sha256: hash };
}

async function writeVersion(id: string, version: number, upload: ImageUpload, generation: SceneGeneration) {
  const file = `scene_v${version}${imageExt(upload.name)}`;
  const size = readImageSize(upload.bytes);
  if (!size) throw new StudioError("validation", "The uploaded scene image is not a readable PNG or JPEG.");
  await writeBufferExclusive(sceneFile(id, file), upload.bytes);
  let workflowFile = generation.workflowFile;
  if (upload.workflow !== undefined) {
    workflowFile = `scene_v${version}.workflow.api.json`;
    await writeJsonAtomic(sceneFile(id, workflowFile), upload.workflow);
  }
  return {
    image: { file, sha256: sha256(upload.bytes), width: size.width, height: size.height },
    generation: { ...generation, workflowFile },
  };
}

export async function createScene(raw: CreateSceneInput, upload: ImageUpload, at = new Date().toISOString()): Promise<Scene> {
  const input = CreateSceneFields.parse(raw);
  const id = assertSafeId(input.id);
  if (await sceneExists(id)) throw new StudioError("validation", `Scene "${id}" already exists; replace its image to regenerate it.`);
  const actorRef = await actorRefFor(input.actorId, input.kind);
  const { image, generation } = await writeVersion(id, 1, upload, input.generation);
  return writeScene({
    schema: "studio.scene.v1",
    finishes: [],
    id,
    projectId: input.projectId,
    kind: input.kind,
    displayName: input.displayName,
    description: input.description,
    actorId: input.actorId,
    actorRef,
    version: 1,
    image,
    generation,
    dialogue: input.dialogue,
    experimental: input.experimental,
    qc: { checks: {}, evidence: [] },
    approval: pendingApproval(),
    history: [{ at, event: "created", detail: `v1 ${image.file}` }],
    createdAt: at,
    updatedAt: at,
  });
}

/** Regenerate one scene: new image version, approval and QC reset, master reference re-snapshotted. */
export async function replaceSceneImage(
  id: string,
  upload: ImageUpload,
  generation: SceneGeneration,
  opts: { experimental?: boolean } = {},
  at = new Date().toISOString(),
): Promise<Scene> {
  const scene = await readScene(id);
  const version = scene.version + 1;
  const actorRef = await actorRefFor(scene.actorId, scene.kind);
  const written = await writeVersion(id, version, upload, generation);
  const prior = scene.approval.status === "approved" ? `; v${scene.version} approval invalidated` : "";
  const fulfils = scene.pendingRegeneration ? `; fulfils regeneration request by ${scene.pendingRegeneration.by}` : "";
  return writeScene({
    ...scene,
    version,
    actorRef,
    ...written,
    experimental: opts.experimental ?? false,
    qc: { checks: {}, evidence: [] },
    approval: pendingApproval(),
    pendingRegeneration: null,
    promotion: undefined,
    history: [...scene.history, { at, event: "image_replaced", detail: `v${version} ${written.image.file}${prior}${fulfils}` }],
    updatedAt: at,
  });
}

/** Attach a QC comparison (e.g. master | still at the same facial scale) to the current version. */
export async function attachSceneEvidence(id: string, upload: { bytes: Buffer; name: string }, at = new Date().toISOString()): Promise<Scene> {
  const scene = await readScene(id);
  const safe = path.basename(upload.name).replace(/[^A-Za-z0-9._-]/g, "_");
  const file = `evidence_v${scene.version}_${safe}`;
  await writeBufferExclusive(sceneFile(id, file), upload.bytes);
  return writeScene({
    ...scene,
    qc: { ...scene.qc, evidence: [...scene.qc.evidence, file] },
    history: [...scene.history, { at, event: "evidence_attached", detail: file }],
    updatedAt: at,
  });
}

/** Metadata edits that do not change the image (and so keep its approval). */
export async function updateScene(id: string, raw: unknown, at = new Date().toISOString()): Promise<Scene> {
  const patch = UpdateSceneFields.parse(raw);
  const scene = await readScene(id);
  return writeScene({ ...scene, ...patch, updatedAt: at });
}

/**
 * Owner asks for one scene to be regenerated: the current version is rejected,
 * and the next version slot is recorded. No GPU job is started; the new still
 * arrives through replaceSceneImage. Other scenes are untouched.
 */
export async function requestSceneRegeneration(id: string, input: { by: string; notes?: string }, at = new Date().toISOString()): Promise<Scene> {
  const scene = await readScene(id);
  if (scene.pendingRegeneration) throw new StudioError("validation", `Scene ${id} already has a pending regeneration request for v${scene.pendingRegeneration.version}.`);
  const notes = input.notes?.trim() ?? "";
  const version = scene.version + 1;
  return writeScene({
    ...scene,
    approval: decide({ decision: "reject", by: input.by, notes: notes || "regeneration requested", pins: {}, at }),
    pendingRegeneration: { version, by: input.by, at, notes },
    history: [...scene.history, { at, event: "regeneration_requested", detail: `v${version} slot${notes ? `: ${notes}` : ""}` }],
    updatedAt: at,
  });
}
