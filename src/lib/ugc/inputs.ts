/** Resolve and validate the source assets for a talking clip (actor portrait + voice take). */
import { access, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { actorDir, readActor } from "@/lib/actors/store";
import type { Actor } from "@/lib/actors/schema";
import { readWavInfo, type WavInfo } from "@/lib/media/wav";
import { readVoice, voiceDir } from "@/lib/voices/store";
import type { VoiceProfile } from "@/lib/voices/schema";

export type TalkingInputs = {
  actor: Actor;
  voice: VoiceProfile;
  takeFile: string;
  takeText: string;
  portraitName: string;
  portraitPath: string;
  portrait: Buffer;
  audioPath: string;
  audio: Buffer;
  wav: WavInfo;
  sha256: { portrait: string; audio: string };
};

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

export async function resolveTalkingInputs(actorId: string, voiceId: string, takeFileRaw: string): Promise<TalkingInputs> {
  const actor = await readActor(actorId);
  const voice = await readVoice(voiceId);
  const portraitName = actor.references.masterPortrait;
  if (!portraitName) throw new StudioError("validation", "This actor has no portrait still to drive the clip.");
  const takeFile = path.basename(takeFileRaw);
  const sample = voice.samples.find((s) => s.file === takeFile);
  if (!sample) throw new StudioError("validation", `Take "${takeFile}" is not on voice profile ${voice.id}.`);

  const portraitPath = path.join(actorDir(actor.id), portraitName);
  const audioPath = path.join(voiceDir(voice.id), takeFile);
  try {
    await access(portraitPath);
    await access(audioPath);
  } catch {
    throw new StudioError("validation", "Portrait or voice take file is missing on disk.");
  }
  const portrait = await readFile(portraitPath);
  const audio = await readFile(audioPath);
  const wav = readWavInfo(audio);
  if (!wav) throw new StudioError("validation", "The selected take is not a readable WAV file.");
  return {
    actor,
    voice,
    takeFile,
    takeText: sample.text,
    portraitName,
    portraitPath,
    portrait,
    audioPath,
    audio,
    wav,
    sha256: { portrait: sha(portrait), audio: sha(audio) },
  };
}
