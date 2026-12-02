import { describe, expect, it, vi } from "vitest";
import { loadBenchmark, loadBenchmarkGraph } from "@/lib/recipes/benchmark";
import { seedActor, useTempLibrary, wav } from "@/lib/testing/library-fixture";
import { reviewTake, reviewVoiceProfile } from "@/lib/voices/approval";
import { importTake } from "@/lib/voices/import";
import { createVoice, readVoice, writeVoice } from "@/lib/voices/store";
import { dryRunTalkingClip } from "./plan";
import { CreateUgcClipInput } from "./schema";
import { ugcClipExists } from "./store";

vi.mock("@/lib/comfy/client", () => ({})); // a dry run must never reach ComfyUI

const RECIPE = "ltx-2.5-a2v-two-stage";
const B1 = "b1-cp3b-official-two-stage";
type Graph = Record<string, { class_type?: string; inputs?: unknown }>;
const strip = (g: Graph, skip: string[]) => Object.fromEntries(Object.entries(g).filter(([id]) => !skip.includes(id)).map(([id, n]) => [id, { class_type: n.class_type, inputs: n.inputs }]));

async function voiceWithTake(seconds: number, approve: boolean) {
  await createVoice({ id: "v1", displayName: "V", speaker: "s", language: "English", engineId: "external-import", external: { provider: "p", model: "m", license: "l" } });
  let voice = await importTake(await readVoice("v1"), { bytes: wav(seconds, 24000, 3), text: "line", source: { provider: "p", license: "l" } });
  const file = voice.samples[0]!.file;
  if (approve) {
    voice = await writeVoice(reviewVoiceProfile(voice, { decision: "approve", by: "Owner" }));
    await writeVoice(await reviewTake(voice, file, { decision: "approve", by: "Owner" }));
  }
  return file;
}

describe("talking-clip dry run", () => {
  useTempLibrary();

  it("refuses unapproved inputs exactly like a real run, and writes nothing", async () => {
    await seedActor("a1");
    const file = await voiceWithTake(2, false);
    await expect(dryRunTalkingClip(CreateUgcClipInput.parse({ id: "c1", actorId: "a1", voiceId: "v1", takeFile: file }))).rejects.toThrow(/Talking clip refused/);
    const exp = await dryRunTalkingClip(CreateUgcClipInput.parse({ id: "c1", actorId: "a1", voiceId: "v1", takeFile: file, experimental: true }));
    expect(exp.experimental).toBe(true);
    expect(await ugcClipExists("c1")).toBe(false);
  });

  it("with approved inputs and the B1 benchmark, builds the B1 graph (except per-job image, audio and output names)", async () => {
    await seedActor("a1", { approve: true });
    const b = loadBenchmark(RECIPE, B1);
    const file = await voiceWithTake(b.expected.audioS, true);
    const plan = await dryRunTalkingClip(CreateUgcClipInput.parse({ id: "c1", actorId: "a1", voiceId: "v1", takeFile: file, benchmarkId: B1, prompt: b.run.prompt }));
    expect(plan).toMatchObject({ experimental: false, unapprovedInputs: [], seed: 42, benchmark: { id: B1 }, expected: { frames: 89, fps: 24, width: 1088, height: 1920 } });
    const skip = ["1", "2", "26"];
    expect(strip(plan.graph as Graph, skip)).toEqual(strip(loadBenchmarkGraph(RECIPE, b) as Graph, skip));
  });
});
