import { describe, expect, it } from "vitest";
import { assertSpeaker, getVoiceEngine } from "./engine";
import { voiceProfilePin } from "./approval";
import { VoiceProfileSchema, type VoiceProfile } from "./schema";
import { sha256 } from "@/lib/media/hash";

const base: VoiceProfile = VoiceProfileSchema.parse({
  schema: "studio.voice.v1",
  id: "v1",
  displayName: "V",
  actorId: null,
  engine: { id: "qwen3-tts-1.7b-designed", model: "Qwen/Qwen3-TTS-12Hz-1.7B-Base", license: "Apache-2.0" },
  characteristics: { speaker: "designed", language: "English", instruct: "warm" },
  samples: [],
  createdAt: "2026-12-03T00:00:00.000Z",
  updatedAt: "2026-12-03T00:00:00.000Z",
  approval: { status: "draft", by: null, at: null },
});

describe("designed voices", () => {
  it("registers the 1.7B designed engine with its single speaker id", () => {
    const engine = getVoiceEngine("qwen3-tts-1.7b-designed");
    expect(engine.license).toBe("Apache-2.0");
    expect(engine.local).toBe(true);
    expect(assertSpeaker(engine, "Designed")).toBe("designed");
  });
  it("refuses to speak without a reference take", async () => {
    const engine = getVoiceEngine("qwen3-tts-1.7b-designed");
    await expect(engine.synthesize({ text: "hi", speaker: "designed", language: "English", instruct: "", seed: 1, outputPath: "x.wav" })).rejects.toThrow(/reference/);
  });
  it("keeps the old pin for profiles without a reference and pins the reference hash when present", () => {
    expect(voiceProfilePin(base)).toBe(sha256(JSON.stringify({ engine: base.engine, characteristics: base.characteristics })));
    const a = voiceProfilePin({ ...base, reference: { file: "a.wav", text: "t", sha256: "aaa" } });
    const b = voiceProfilePin({ ...base, reference: { file: "a.wav", text: "t", sha256: "bbb" } });
    expect(a).not.toBe(b);
    expect(a).not.toBe(voiceProfilePin(base));
  });
});
