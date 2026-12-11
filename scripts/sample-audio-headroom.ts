/**
 * Re-mux an actor's sample clip with headroom, from the voice take it was made with. CPU only:
 * the video stream is copied, nothing is generated. The source WAVs are clean; the clipping comes
 * from encoding a hot take (peak about -1.4 dBFS) to AAC with no headroom, where the decoded
 * signal overshoots full scale. Re-encoding from the WAV with the peak at -3 dBFS removes it.
 *
 *   npx tsx scripts/sample-audio-headroom.ts <actorId> [<actorId>...]           measure only
 *   npx tsx scripts/sample-audio-headroom.ts <actorId> --apply                  add sample_vN+1 (pending review)
 *
 * --apply adds a new sample version through setActorSample: the old file stays, and the new one
 * waits for a person's review like any other sample.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setActorSample } from "../src/lib/actors/sample";
import { actorDir, readActor } from "../src/lib/actors/store";
import { readVoice, voiceDir } from "../src/lib/voices/store";

const TARGET_PEAK_DB = -3;
const apply = process.argv.includes("--apply");
const ids = process.argv.slice(2).filter((a) => !a.startsWith("--"));

/** Peak (dBFS) and the count of samples at full scale, from the decoded audio. */
function measure(file: string): { peakDb: number; clipped: number } {
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-map", "0:a:0", "-f", "s16le", "-ac", "1", "-acodec", "pcm_s16le", "-"], { maxBuffer: 1 << 28, windowsHide: true });
  let peak = 0;
  let clipped = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) {
    const v = Math.abs(pcm.readInt16LE(i));
    if (v > peak) peak = v;
    if (v >= 32767) clipped++;
  }
  return { peakDb: peak ? 20 * Math.log10(peak / 32768) : -Infinity, clipped };
}

async function one(actorId: string): Promise<void> {
  const actor = await readActor(actorId);
  if (!actor.sample) throw new Error(`${actorId} has no sample clip.`);
  const voiceId = actor.references.voiceProfile;
  if (!voiceId) throw new Error(`${actorId} has no primary voice.`);
  const voice = await readVoice(voiceId);
  const takes = voice.samples.filter((s) => s.text.trim() === actor.sample!.text.trim());
  if (takes.length !== 1) throw new Error(`${actorId}: ${takes.length} takes of the sample's words in ${voiceId}; cannot tell which one the clip used.`);
  const take = path.join(voiceDir(voiceId), takes[0]!.file);
  const clip = path.join(actorDir(actorId), actor.sample.file);
  const before = measure(clip);
  const source = measure(take);
  const gain = TARGET_PEAK_DB - source.peakDb;
  const tmp = mkdtempSync(path.join(os.tmpdir(), "sample-headroom-"));
  try {
    const out = path.join(tmp, "sample.mp4");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", clip, "-i", take, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", `volume=${gain.toFixed(2)}dB`, "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out], { windowsHide: true });
    const after = measure(out);
    console.log(`${actorId}: clip ${actor.sample.file} peak ${before.peakDb.toFixed(2)} dBFS, ${before.clipped} clipped | take ${takes[0]!.file} peak ${source.peakDb.toFixed(2)} dBFS, ${source.clipped} clipped | remux gain ${gain.toFixed(2)} dB -> peak ${after.peakDb.toFixed(2)} dBFS, ${after.clipped} clipped`);
    if (!apply) return;
    if (after.clipped) throw new Error(`${actorId}: the remux still clips; nothing was saved.`);
    const next = await setActorSample(actorId, readFileSync(out), { text: actor.sample.text, note: `${actor.sample.note} | audio re-muxed from ${takes[0]!.file} at ${TARGET_PEAK_DB} dBFS peak (was ${before.clipped} clipped samples); video copied` });
    console.log(`${actorId}: saved ${next.sample!.file}, pending review`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

(async () => {
  if (!ids.length) throw new Error("Name at least one actor id.");
  for (const id of ids) await one(id);
})().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
