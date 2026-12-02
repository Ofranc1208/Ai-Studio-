import { describe, expect, it } from "vitest";
import { assertSpeaker, getVoiceEngine } from "./engine";

describe("voice engine registry", () => {
  const engine = getVoiceEngine("qwen3-tts-0.6b-customvoice");
  it("normalises valid speakers and never substitutes", () => {
    expect(assertSpeaker(engine, "aiden")).toBe("Aiden");
    expect(() => assertSpeaker(engine, "")).toThrow(/not offered/);
    expect(() => assertSpeaker(engine, "Morgan")).toThrow(/not offered/);
  });
  it("declares presentation for every speaker so actor/voice mismatch is visible", () => {
    expect(engine.speakers.every((s) => s.presentation === "male" || s.presentation === "female")).toBe(true);
    expect(engine.speakers.find((s) => s.id === "Serena")?.presentation).toBe("female");
  });
  it("rejects unknown engines", () => {
    expect(() => getVoiceEngine("gemini-tts")).toThrow(/Unknown/);
  });
});
