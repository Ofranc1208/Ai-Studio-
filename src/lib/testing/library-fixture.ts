/**
 * Test-only helpers: a throwaway library root plus minimal actor, voice, scene
 * and clip records. Never points at the real D: library.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach } from "vitest";
import { reviewActorReference } from "@/lib/actors/approval";
import { actorDir, createActor, readActor, writeActor } from "@/lib/actors/store";
import { attachSceneEvidence, createScene } from "@/lib/scenes/register";
import { loadSceneContext, requiredSceneChecks, reviewScene } from "@/lib/scenes/approval";
import { writeScene } from "@/lib/scenes/store";
import { initialQuality } from "@/lib/quality/schema";
import { UgcClipSchema, type UgcClip } from "@/lib/ugc/schema";
import { ugcDir, writeUgcClip } from "@/lib/ugc/store";
import { reviewTake, reviewVoiceProfile } from "@/lib/voices/approval";
import { importTake } from "@/lib/voices/import";
import { createVoice, readVoice, writeVoice } from "@/lib/voices/store";

export function useTempLibrary(): { root: () => string } {
  let root = "";
  const prev = process.env.STUDIO_LIBRARY_ROOT;
  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "studio-lib-"));
    process.env.STUDIO_LIBRARY_ROOT = root;
  });
  afterEach(async () => {
    if (prev === undefined) delete process.env.STUDIO_LIBRARY_ROOT;
    else process.env.STUDIO_LIBRARY_ROOT = prev;
    await rm(root, { recursive: true, force: true });
  });
  return { root: () => root };
}

/** Smallest valid PNG header with the given size; `salt` makes the bytes (and hash) unique. */
export function png(width = 720, height = 1280, salt = "a"): Buffer {
  const b = Buffer.alloc(33 + salt.length);
  b.writeUInt32BE(0x89504e47, 0);
  b.writeUInt32BE(0x0d0a1a0a, 4);
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12, "ascii");
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  b.write(salt, 33, "ascii");
  return b;
}

/** 16-bit mono PCM WAV of silence; `salt` (0-255) varies the bytes. */
export function wav(seconds = 2, sampleRate = 24000, salt = 0): Buffer {
  const data = Buffer.alloc(Math.round(seconds * sampleRate) * 2, salt);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0, "ascii");
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8, "ascii");
  h.write("fmt ", 12, "ascii");
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36, "ascii");
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

export async function seedActor(id = "test-actor", opts: { approve?: boolean } = {}) {
  await createActor({ id, displayName: "Test Actor", appearance: "", personality: "" });
  const file = "master_portrait.png";
  await writeFile(path.join(actorDir(id), file), png(720, 1280, id));
  const actor = await readActor(id);
  await writeActor({ ...actor, references: { ...actor.references, masterPortrait: file }, approval: { status: "pending_review", by: null, at: null } });
  if (opts.approve) await writeActor(await reviewActorReference(await readActor(id), { decision: "approved", by: "Owner" }));
  return readActor(id);
}

/** Import-only voice with one imported take; optionally approve profile and take. */
export async function seedVoice(id = "test-voice", opts: { approve?: boolean } = {}) {
  await createVoice({
    id,
    displayName: "Test Voice",
    speaker: "provider-voice-a",
    language: "English",
    engineId: "external-import",
    external: { provider: "test-provider", model: "test-model", license: "test licence" },
  });
  let voice = await importTake(await readVoice(id), { bytes: wav(2, 24000, 1), text: "A test line.", source: { provider: "test-provider", license: "test licence" } });
  const file = voice.samples[0]!.file;
  if (opts.approve) {
    voice = await writeVoice(reviewVoiceProfile(voice, { decision: "approve", by: "Owner" }));
    voice = await writeVoice(await reviewTake(voice, file, { decision: "approve", by: "Owner" }));
  }
  return { voice, file };
}

export const ALL_PASS = <T extends string>(ids: readonly T[]) => Object.fromEntries(ids.map((i) => [i, "pass"])) as Record<T, "pass">;

export async function seedScene(id: string, actorId: string, opts: { approve?: boolean; salt?: string } = {}) {
  let scene = await createScene(
    { id, kind: "talking", displayName: id, description: "medium shot", actorId, projectId: "test", generation: { modelId: "test-model", recipeId: null, recipeVersion: null, recipeFingerprint: null, workflowFile: null, prompt: "p", negative: "", seed: 1, settings: {}, identityMethod: "test" }, dialogue: null, experimental: false },
    { bytes: png(1088, 1920, opts.salt ?? id), name: "still.png" },
  );
  if (opts.approve) {
    scene = await attachSceneEvidence(id, { bytes: png(10, 10, "cmp"), name: "compare.png" });
    const ctx = await loadSceneContext(scene);
    scene = await writeScene(reviewScene(ctx, { decision: "approve", by: "Owner", checks: ALL_PASS(requiredSceneChecks(scene)) }));
  }
  return scene;
}

/** A saved clip record (no GPU): writes clip.mp4 and the record with the given pins. */
export async function seedClip(id: string, fields: Partial<UgcClip> & Pick<UgcClip, "actorId" | "voiceId" | "takeFile">): Promise<UgcClip> {
  await mkdir(ugcDir(id), { recursive: true });
  await writeFile(path.join(ugcDir(id), "clip.mp4"), Buffer.from(`video-${id}`));
  return writeUgcClip(
    UgcClipSchema.parse({
      schema: "studio.ugc-clip.v2", id, displayName: id, videoFile: "clip.mp4", posterFile: null, prompt: "p", seed: 42,
      recipeId: "r", recipeFingerprint: "f", promptId: null, width: 1088, height: 1920, durationS: 3.7, fps: 24, frameCount: 89,
      elapsedMs: null, createdAt: "c", updatedAt: "u", approval: { status: "pending_review", by: null, at: null },
      quality: initialQuality(), sourcePending: { portrait: false, voice: false }, job: { status: "success" }, experimental: false,
      ...fields,
    }),
  );
}
