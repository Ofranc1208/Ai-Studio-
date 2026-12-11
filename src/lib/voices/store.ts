import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { VoiceProfileSchema, type VoiceProfile } from "./schema";
import { assertSafeId, resolveUnder, voicesRoot } from "@/lib/storage/paths";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { StudioError } from "@/lib/comfy/errors";
import { readActor, writeActor } from "@/lib/actors/store";
import type { z } from "zod";
import type { VoiceCharacteristicsSchema } from "./schema";
type VoiceCharacteristics = z.infer<typeof VoiceCharacteristicsSchema>;
import { pendingApproval } from "@/lib/quality/approval";
import { assertSpeaker, getVoiceEngine, IMPORT_ENGINE_ID } from "./engine";
import { QWEN3_TTS } from "./qwen3-engine";

export function voiceDir(id: string): string {
  return resolveUnder(voicesRoot(), assertSafeId(id));
}

export function voiceMetaPath(id: string): string {
  return path.join(voiceDir(id), "voice.json");
}

export async function ensureVoicesRoot(): Promise<{ ok: boolean; path: string; error?: string }> {
  const root = voicesRoot();
  try {
    await mkdir(root, { recursive: true });
    await access(root);
    return { ok: true, path: root };
  } catch (error) {
    return { ok: false, path: root, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function listVoices(): Promise<VoiceProfile[]> {
  const ready = await ensureVoicesRoot();
  if (!ready.ok) return [];
  const entries = await readdir(ready.path, { withFileTypes: true });
  const voices: VoiceProfile[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      voices.push(await readVoice(entry.name));
    } catch {
      // Skip unreadable folders.
    }
  }
  return voices.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readVoice(id: string): Promise<VoiceProfile> {
  const raw = await readFile(voiceMetaPath(id), "utf8");
  return VoiceProfileSchema.parse(JSON.parse(raw));
}

export async function writeVoice(voice: VoiceProfile): Promise<VoiceProfile> {
  const parsed = VoiceProfileSchema.parse(voice);
  try {
    await access(voiceMetaPath(parsed.id));
  } catch {
    await mkdir(voiceDir(parsed.id), { recursive: true });
  }
  await writeJsonAtomic(voiceMetaPath(parsed.id), parsed);
  return parsed;
}

export type CreateVoiceInput = {
  id: string;
  displayName: string;
  actorId?: string | null;
  speaker: string;
  language: string;
  instruct?: string;
  seed?: number;
  /** Registered engine id (default: the local Qwen3-TTS engine) or IMPORT_ENGINE_ID. */
  engineId?: string;
  /** Required for import-only profiles: who rendered the audio, which model, under what licence. */
  external?: { provider: string; model: string; license: string };
  /** How the actor link is made: primary (references.voiceProfile, default) or local (references.localVoiceProfile, the free on-PC voice next to the primary). */
  role?: "primary" | "local";
};

function engineRecord(input: CreateVoiceInput): { engine: VoiceProfile["engine"]; speaker: string } {
  const engineId = input.engineId ?? QWEN3_TTS.id;
  if (engineId === IMPORT_ENGINE_ID) {
    const ext = input.external;
    if (!ext?.provider.trim() || !ext.license.trim()) {
      throw new StudioError("validation", "Import-only voices need the external provider and licence.");
    }
    return { engine: { id: IMPORT_ENGINE_ID, provider: ext.provider, model: ext.model, license: ext.license }, speaker: input.speaker.trim() };
  }
  const engine = getVoiceEngine(engineId);
  return { engine: { id: engine.id, model: engine.model, license: engine.license }, speaker: assertSpeaker(engine, input.speaker) };
}

export async function createVoice(input: CreateVoiceInput): Promise<VoiceProfile> {
  const id = assertSafeId(input.id);
  const { engine, speaker } = engineRecord(input);
  const ready = await ensureVoicesRoot();
  if (!ready.ok) throw new StudioError("unknown", `Voice library is unavailable: ${ready.error}`);
  try {
    await access(voiceMetaPath(id));
    throw new StudioError("validation", `Voice "${id}" already exists.`);
  } catch (error) {
    if (error instanceof StudioError) throw error;
  }
  const now = new Date().toISOString();
  const actorId = input.actorId?.trim() ? assertSafeId(input.actorId) : null;
  const voice: VoiceProfile = {
    schema: "studio.voice.v1",
    id,
    displayName: input.displayName,
    actorId,
    engine,
    characteristics: {
      speaker,
      language: input.language,
      instruct: input.instruct?.trim() ?? "",
      ...(input.seed !== undefined ? { seed: input.seed } : {}),
    },
    samples: [],
    measurements: [],
    createdAt: now,
    updatedAt: now,
    approval: { ...pendingApproval(), status: "draft" },
  };
  await writeVoice(voice);
  if (actorId) await (input.role === "local" ? linkLocalVoiceToActor(actorId, id) : linkVoiceToActor(actorId, id));
  return voice;
}

export async function linkVoiceToActor(actorId: string, voiceId: string): Promise<void> {
  const actor = await readActor(actorId);
  const now = new Date().toISOString();
  actor.references.voiceProfile = voiceId;
  actor.updatedAt = now;
  actor.productionHistory.push({ at: now, event: "voice_linked", detail: voiceId });
  await writeActor(actor);
}

/** Link a free local voice as the actor's secondary voice; the primary (e.g. Gemini) link is untouched. */
export async function linkLocalVoiceToActor(actorId: string, voiceId: string): Promise<void> {
  const actor = await readActor(actorId);
  const now = new Date().toISOString();
  actor.references.localVoiceProfile = voiceId;
  actor.updatedAt = now;
  actor.productionHistory.push({ at: now, event: "local_voice_linked", detail: voiceId });
  await writeActor(actor);
}

export type UpdateVoiceInput = { displayName?: string; actorId?: string | null; characteristics?: Partial<VoiceCharacteristics> };

/** Edit a profile. Changing characteristics changes the voice.profile pin, which invalidates its approval at the next gate. */
export async function updateVoice(id: string, input: UpdateVoiceInput): Promise<VoiceProfile> {
  const voice = await readVoice(id);
  if (input.displayName) voice.displayName = input.displayName;
  if (input.characteristics) voice.characteristics = { ...voice.characteristics, ...input.characteristics };
  if (input.actorId !== undefined) {
    voice.actorId = input.actorId;
    if (input.actorId) await linkVoiceToActor(input.actorId, voice.id);
  }
  voice.updatedAt = new Date().toISOString();
  return writeVoice(voice);
}
