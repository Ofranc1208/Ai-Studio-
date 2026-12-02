/**
 * Import an externally rendered WAV (e.g. Google Gemini TTS) as a take on a
 * voice profile. The original bytes are kept verbatim; provenance and usage
 * rights are recorded in the take and a sidecar. Imported takes start
 * pending_review like generated ones.
 */
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { readWavInfo } from "@/lib/media/wav";
import { pendingApproval } from "@/lib/quality/approval";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import { TakeSourceSchema, type TakeSource, type VoiceProfile } from "./schema";
import { voiceDir, writeVoice } from "./store";

export type ImportTakeInput = {
  bytes: Buffer;
  text: string;
  source: Omit<TakeSource, "kind">;
};

export async function importTake(voice: VoiceProfile, input: ImportTakeInput, now = new Date()): Promise<VoiceProfile> {
  const text = input.text.trim();
  if (!text) throw new StudioError("validation", "The spoken text of the take is required.");
  const source = TakeSourceSchema.parse({ ...input.source, kind: "import" });
  const info = readWavInfo(input.bytes);
  if (!info) throw new StudioError("validation", "The uploaded file is not a readable PCM WAV.");

  const hash = sha256(input.bytes);
  if (voice.samples.some((s) => s.sha256 === hash)) throw new StudioError("validation", "This WAV is already a take on this profile.");

  const at = now.toISOString();
  const file = `take_import_${at.replace(/[:.]/g, "-")}.wav`;
  const dest = path.join(voiceDir(voice.id), file);
  await writeBufferExclusive(dest, input.bytes);
  await writeJsonAtomic(`${dest}.json`, {
    schema: "studio.sidecar.v1",
    file,
    created: at,
    recipe: { id: "import" },
    inputs: { text },
    source,
    audio: { sha256: hash, sampleRate: info.sampleRate, channels: info.channels, durationS: info.durationS },
    review: { status: "pending", by: null, notes: "" },
  });

  return writeVoice({
    ...voice,
    samples: [
      ...voice.samples,
      { file, text, createdAt: at, sha256: hash, durationS: info.durationS, sampleRate: info.sampleRate, source, approval: pendingApproval() },
    ],
    updatedAt: at,
  });
}
