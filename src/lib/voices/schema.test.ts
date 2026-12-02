import { describe, expect, it } from "vitest";
import { VoiceProfileSchema } from "./schema";

describe("voice profile schema", () => {
  it("accepts a valid pending profile", () => {
    const parsed = VoiceProfileSchema.parse({
      schema: "studio.voice.v1",
      id: "avery-quinn-voice-01",
      displayName: "Avery Quinn",
      actorId: "zynava-presenter-01",
      engine: {
        id: "qwen3-tts-0.6b-customvoice",
        model: "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice",
        license: "Apache-2.0",
      },
      characteristics: { speaker: "Serena", language: "English", instruct: "Calm and warm." },
      samples: [],
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      approval: { status: "pending_review", by: null, at: null },
    });
    expect(parsed.id).toBe("avery-quinn-voice-01");
  });
});
