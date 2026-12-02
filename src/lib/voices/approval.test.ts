import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { seedVoice, useTempLibrary, wav } from "@/lib/testing/library-fixture";
import { dialogueChecks, findTake, reviewTake, takeSha } from "./approval";
import { generateSpeech } from "./generate";
import { importTake } from "./import";
import { createVoice, readVoice, voiceDir } from "./store";

describe("dialogue-audio gate", () => {
  useTempLibrary();

  it("requires both the voice profile and the take to be approved", async () => {
    const { voice, file } = await seedVoice("v1");
    const take = findTake(voice, file);
    const checks = dialogueChecks(voice, take, await takeSha(voice, take));
    expect(checks.map((c) => c.ok)).toEqual([false, false]);
  });

  it("passes when approved, and invalidates on a changed take file or changed voice characteristics", async () => {
    const { voice, file } = await seedVoice("v1", { approve: true });
    const take = findTake(voice, file);
    expect(dialogueChecks(voice, take, await takeSha(voice, take)).every((c) => c.ok)).toBe(true);

    const restyled = { ...voice, characteristics: { ...voice.characteristics, instruct: "excited" } };
    expect(dialogueChecks(restyled, take, await takeSha(voice, take))[0]).toMatchObject({ ok: false, reason: expect.stringContaining("voice.profile") });

    await writeFile(path.join(voiceDir("v1"), file), wav(2, 24000, 9));
    expect(dialogueChecks(voice, take, await takeSha(voice, take))[1]).toMatchObject({ ok: false, reason: expect.stringContaining("voice.take") });
  });

  it("refuses to approve a take whose bytes no longer match what was recorded", async () => {
    const { voice, file } = await seedVoice("v1");
    await writeFile(path.join(voiceDir("v1"), file), wav(2, 24000, 7));
    await expect(reviewTake(voice, file, { decision: "approve", by: "Owner" })).rejects.toThrow(/changed/);
  });
});

describe("external WAV import (interchangeable providers)", () => {
  useTempLibrary();

  it("imports a WAV verbatim as a pending take with provenance and usage rights", async () => {
    const { voice } = await seedVoice("v1");
    const bytes = wav(3, 24000, 3);
    const next = await importTake(voice, { bytes, text: "Second line.", source: { provider: "google-gemini-tts", model: "m", voice: "voice-x", license: "commercial", usageRights: "per provider terms" } });
    const take = next.samples.at(-1)!;
    expect(take).toMatchObject({ text: "Second line.", durationS: 3, approval: { status: "pending_review" }, source: { kind: "import", provider: "google-gemini-tts", usageRights: "per provider terms" } });
    expect(await takeSha(next, take)).toBe(take.sha256);
  });

  it("rejects non-WAV bytes and duplicate imports", async () => {
    const { voice } = await seedVoice("v1");
    await expect(importTake(voice, { bytes: Buffer.from("not a wav file at all, definitely not RIFF".repeat(2)), text: "x", source: { provider: "p", license: "l" } })).rejects.toThrow(/WAV/);
    const bytes = wav(1.5, 24000, 4);
    const once = await importTake(voice, { bytes, text: "x", source: { provider: "p", license: "l" } });
    await expect(importTake(once, { bytes, text: "x", source: { provider: "p", license: "l" } })).rejects.toThrow(/already/);
  });

  it("keeps the local Qwen3-TTS engine as the default and refuses generation on import-only profiles", async () => {
    const local = await createVoice({ id: "v-local", displayName: "Local", speaker: "aiden", language: "English" });
    expect(local.engine).toMatchObject({ id: "qwen3-tts-0.6b-customvoice", license: "Apache-2.0" });
    expect(local.characteristics.speaker).toBe("Aiden");
    await expect(createVoice({ id: "v-bad", displayName: "Bad", speaker: "nobody", language: "English" })).rejects.toThrow(/not offered/);
    const { voice } = await seedVoice("v1");
    await expect(generateSpeech(await readVoice(voice.id), { text: "hello" })).rejects.toThrow(/import-only/);
  });
});
