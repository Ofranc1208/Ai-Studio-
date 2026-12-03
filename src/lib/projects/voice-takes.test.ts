import { describe, expect, it } from "vitest";
import { pcmToWav } from "@/lib/voices/gemini-tts";
import { importTake } from "@/lib/voices/import";
import { createVoice, readVoice, writeVoice } from "@/lib/voices/store";
import { reviewVoiceProfile } from "@/lib/voices/approval";
import { readActor, writeActor } from "@/lib/actors/store";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { makeVoiceTakes, pickVoice, type VoiceDeps } from "./voice-takes";
import { createProject, readProject } from "./store";

function voiceLike(seconds: number): Buffer {
  const sr = 24000, n = Math.round(seconds * sr), pcm = Buffer.alloc(n * 2);
  let ph = 0;
  for (let i = 0; i < n; i++) { const f = 110 + 40 * (0.5 - 0.5 * Math.cos((i / n) * Math.PI * 4)); ph += (2 * Math.PI * f) / sr; const g = (i / sr) % 0.9 < 0.75 ? 1 : 0; pcm.writeInt16LE(Math.round(g * 0.3 * (Math.sin(ph) + 0.5 * Math.sin(2 * ph)) * 20000), i * 2); }
  return pcmToWav(pcm);
}

async function gemVoice(id: string) {
  await createVoice({ id, displayName: "Gemini Orus", speaker: "Orus", language: "English", engineId: "external-import", external: { provider: "Google Gemini TTS", model: "gemini-tts", license: "paid" } });
  return writeVoice(reviewVoiceProfile(await readVoice(id), { decision: "approve", by: "Owner" }));
}

describe("Draft voice takes", () => {
  useTempLibrary();

  it("Gemini primary only when the app has Gemini; else it reports why", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const a = { ...(await readActor("diego")), references: { ...(await readActor("diego")).references, voiceProfile: "diego-gem", localVoiceProfile: null } };
    expect((await pickVoice(a, null, true)).route?.via).toBe("gemini");
    const off = await pickVoice(a, null, false);
    expect(off.route).toBeNull();
    expect(off.why).toMatch(/no Gemini key/);
  });

  it("makes one take per talking shot, auto-approves on measured checks, attaches it", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const actor = await readActor("diego");
    await writeActor({ ...actor, presentation: { subject: "man", pronoun: "His" }, references: { ...actor.references, voiceProfile: "diego-gem" } });
    await createProject({ id: "v1", displayName: "V", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "diego", voiceId: null, role: "" }], script: { lines: [{ id: "L1", narration: "Compare the exact model across stores first." }] }, shots: [{ id: "t1", order: 1, durationS: 3, technique: "talking", lineIds: ["L1"], refs: { characterId: "diego" } }, { id: "b1", order: 2, durationS: 2, technique: "still-motion" }] });
    const deps: VoiceDeps = { geminiOn: () => true, speakLocal: async () => { throw new Error("not expected"); }, speakGemini: async (v, text) => importTake(v, { bytes: voiceLike(2.9), text, source: { provider: "Google Gemini TTS", license: "paid" } }) };
    const r = await makeVoiceTakes("v1", {}, deps);
    expect(r).toHaveLength(1);
    expect(r[0]!.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r[0]!.approved).toBe(true);
    const p = await readProject("v1");
    const t = p.shots.find((s) => s.id === "t1")!;
    expect(t.audio).toMatchObject({ kind: "voiceTake", id: "diego-gem" });
    expect(t.durationS).toBeCloseTo(2.9, 1);
    const take = (await readVoice("diego-gem")).samples.find((s) => s.file === t.audio!.file)!;
    expect(take.approval?.status).toBe("approved");
    expect(take.approval?.by).toBe("Studio auto-check");
    expect(await makeVoiceTakes("v1", {}, deps)).toEqual([]);
  });

  it("gates on WER from the local recognizer when it is installed", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const actor = await readActor("diego");
    await writeActor({ ...actor, presentation: { subject: "man", pronoun: "His" }, references: { ...actor.references, voiceProfile: "diego-gem" } });
    await createProject({ id: "v2", displayName: "V", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "diego", voiceId: null, role: "" }], script: { lines: [{ id: "L1", narration: "Find the best price at Zynava today." }, { id: "L2", narration: "Compare the exact model across stores first." }] }, shots: [{ id: "t1", order: 1, durationS: 3, technique: "talking", lineIds: ["L1"], refs: { characterId: "diego" } }, { id: "t2", order: 2, durationS: 3, technique: "talking", lineIds: ["L2"], refs: { characterId: "diego" } }] });
    let n = 0;
    const heard = ["Find the best price at Zenava today.", "Compare the wrong thing somewhere else.", "Compare the wrong thing somewhere else."];
    const deps: VoiceDeps = { geminiOn: () => true, speakLocal: async () => { throw new Error("no"); }, speakGemini: async (v, text) => importTake(v, { bytes: voiceLike(2.9 + 0.05 * n++), text, source: { provider: "Google Gemini TTS", license: "paid" } }), transcribe: async () => heard.shift()! };
    const r = await makeVoiceTakes("v2", {}, deps);
    expect(r[0]!.approved).toBe(true);
    expect(r[0]!.checks.find((c) => c.label.startsWith("words match"))!.ok).toBe(true);
    expect(r[1]!.approved).toBe(false);
    expect(r[1]!.attempts).toBe(2);
    const take = (await readVoice("diego-gem")).samples.find((s) => s.file === r[0]!.file)!;
    expect(take.approval?.notes).toMatch(/local recognizer/);
  });
});

describe("pronunciation", () => {
  it("spells brand names the way they are said, for TTS only", async () => {
    const { sayable } = await import("./voice-takes");
    expect(sayable("Find the best price at Zynava.")).toBe("Find the best price at Zy-NAH-va.");
  });
});
