/** Resolve and validate the source assets for a talking clip (conditioning still + dialogue take). */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { actorDir, readActor } from "@/lib/actors/store";
import type { Actor } from "@/lib/actors/schema";
import { sha256 } from "@/lib/media/hash";
import { readWavInfo, type WavInfo } from "@/lib/media/wav";
import type { Scene } from "@/lib/scenes/schema";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { findTake } from "@/lib/voices/approval";
import { readVoice, voiceDir } from "@/lib/voices/store";
import type { VoiceProfile, VoiceSample } from "@/lib/voices/schema";

export type TalkingInputs = {
  actor: Actor;
  scene: Scene | null;
  voice: VoiceProfile;
  take: VoiceSample;
  takeFile: string;
  takeText: string;
  /** Conditioning still: the scene image, a project-file start image, or the actor's master portrait. */
  portraitFrom: "scene" | "startImage" | "masterPortrait";
  portraitName: string;
  portraitPath: string;
  portrait: Buffer;
  audioPath: string;
  audio: Buffer;
  wav: WavInfo;
  sha256: { portrait: string; audio: string };
};

export type TalkingRequest = { actorId: string; sceneId?: string; voiceId?: string; takeFile?: string; imagePath?: string };

async function readOrFail(p: string, what: string): Promise<Buffer> {
  try {
    return await readFile(p);
  } catch {
    throw new StudioError("validation", `${what} file is missing on disk.`);
  }
}

export async function resolveTalkingInputs(req: TalkingRequest): Promise<TalkingInputs> {
  const actor = await readActor(req.actorId);
  const scene = req.sceneId ? await readScene(req.sceneId) : null;
  if (scene && scene.actorId !== actor.id) throw new StudioError("validation", `Scene ${scene.id} belongs to ${scene.actorId ?? "no actor"}, not ${actor.id}.`);

  const voiceId = req.voiceId ?? scene?.dialogue?.voiceId ?? undefined;
  const takeRaw = req.takeFile ?? scene?.dialogue?.takeFile ?? undefined;
  if (!voiceId || !takeRaw) throw new StudioError("validation", "A voice and take are required (directly or via the scene's dialogue audio).");
  const voice = await readVoice(voiceId);
  const take = findTake(voice, takeRaw);

  let portraitFrom: TalkingInputs["portraitFrom"];
  let portraitName: string;
  let portraitPath: string;
  if (req.imagePath) {
    portraitFrom = "startImage";
    portraitName = path.basename(req.imagePath);
    portraitPath = req.imagePath;
  } else if (scene) {
    portraitFrom = "scene";
    portraitName = scene.image.file;
    portraitPath = sceneFile(scene.id, portraitName);
  } else {
    if (!actor.references.masterPortrait) throw new StudioError("validation", "This actor has no portrait still to drive the clip.");
    portraitFrom = "masterPortrait";
    portraitName = actor.references.masterPortrait;
    portraitPath = path.join(actorDir(actor.id), portraitName);
  }
  const audioPath = path.join(voiceDir(voice.id), take.file);
  const portrait = await readOrFail(portraitPath, "Conditioning image");
  const audio = await readOrFail(audioPath, "Voice take");
  const wav = readWavInfo(audio);
  if (!wav) throw new StudioError("validation", "The selected take is not a readable WAV file.");
  return {
    actor,
    scene,
    voice,
    take,
    takeFile: take.file,
    takeText: take.text,
    portraitFrom,
    portraitName,
    portraitPath,
    portrait,
    audioPath,
    audio,
    wav,
    sha256: { portrait: sha256(portrait), audio: sha256(audio) },
  };
}
