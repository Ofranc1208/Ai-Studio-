import { describe, expect, it } from "vitest";
import { pcmToWav } from "@/lib/voices/gemini-tts";
import { importTake } from "@/lib/voices/import";
import { createVoice, readVoice, writeVoice } from "@/lib/voices/store";
import { reviewVoiceProfile } from "@/lib/voices/approval";
import { readActor, writeActor } from "@/lib/actors/store";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { makeVoiceTakes, sayable, shotDirection, type VoiceDeps } from "./voice-takes";
import { lockedVoiceRoute } from "./voice-lock";
import { createProject, readProject, writeProject } from "./store";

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

  it("a Gemini voice is used only when the app has Gemini; otherwise it stops and says so, with no other voice", async () => {
    await gemVoice("diego-gem");
    expect((await lockedVoiceRoute({ actorId: "diego", voiceId: "diego-gem", voiceLock: null }, true)).route?.via).toBe("gemini");
    const off = await lockedVoiceRoute({ actorId: "diego", voiceId: "diego-gem", voiceLock: null }, false);
    expect(off.route).toBeNull();
    expect(off.why).toMatch(/Gemini is not available; no other voice/);
  });

  it("makes one take per talking shot and attaches it; the take waits for the owner's listen (D16: no auto-approval)", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const actor = await readActor("diego");
    await writeActor({ ...actor, presentation: { subject: "man", pronoun: "His" }, references: { ...actor.references, voiceProfile: "diego-gem" } });
    await createProject({ id: "v1", displayName: "V", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "diego", voiceId: null, role: "" }], script: { lines: [{ id: "L1", narration: "Compare the exact model across stores first." }] }, shots: [{ id: "t1", order: 1, durationS: 3, technique: "talking", lineIds: ["L1"], refs: { characterId: "diego" } }, { id: "b1", order: 2, durationS: 2, technique: "still-motion" }] });
    let calls = 0;
    const deps: VoiceDeps = { geminiOn: () => true, speakLocal: async () => { throw new Error("not expected"); }, speakGemini: async (v, text) => { calls++; return importTake(v, { bytes: voiceLike(2.9), text, source: { provider: "Google Gemini TTS", license: "paid" } }); } };
    const r = await makeVoiceTakes("v1", {}, deps);
    expect(r).toHaveLength(1);
    expect(r[0]!.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r[0]!.checksPassed).toBe(true);
    const p = await readProject("v1");
    const t = p.shots.find((s) => s.id === "t1")!;
    expect(t.audio).toMatchObject({ kind: "voiceTake", id: "diego-gem" });
    expect(t.audio!.note).toMatch(/measured checks passed.*needs your listen/);
    expect(t.durationS).toBeCloseTo(2.9, 1);
    const take = (await readVoice("diego-gem")).samples.find((s) => s.file === t.audio!.file)!;
    expect(take.approval?.status).toBe("pending_review");
    expect(p.history.at(-1)!.detail).toMatch(/pending review/);
    // a pending take of the same words is kept, not bought again
    expect(await makeVoiceTakes("v1", {}, deps)).toEqual([]);
    expect(calls).toBe(1);
    // new words for the shot need a new take
    await writeProject({ ...p, script: { ...p.script, lines: [{ ...p.script.lines[0]!, narration: "Check the model number before you buy." }] } });
    expect(await makeVoiceTakes("v1", {}, deps)).toHaveLength(1);
  });

  it("measured checks report, with the recognizer's WER when it is installed; a failure retries once and stays for review", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const actor = await readActor("diego");
    await writeActor({ ...actor, presentation: { subject: "man", pronoun: "His" }, references: { ...actor.references, voiceProfile: "diego-gem" } });
    await createProject({ id: "v2", displayName: "V", brandId: "zynava", format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "diego", voiceId: null, role: "" }], script: { lines: [{ id: "L1", narration: "Find the best price at Zynava today." }, { id: "L2", narration: "Compare the exact model across stores first." }] }, shots: [{ id: "t1", order: 1, durationS: 3, technique: "talking", lineIds: ["L1"], refs: { characterId: "diego" } }, { id: "t2", order: 2, durationS: 3, technique: "talking", lineIds: ["L2"], refs: { characterId: "diego" } }] });
    let n = 0;
    const heard = ["Find the best price at Zenava today.", "Compare the wrong thing somewhere else.", "Compare the wrong thing somewhere else."];
    const deps: VoiceDeps = { geminiOn: () => true, speakLocal: async () => { throw new Error("no"); }, speakGemini: async (v, text) => importTake(v, { bytes: voiceLike(2.9 + 0.05 * n++), text, source: { provider: "Google Gemini TTS", license: "paid" } }), transcribe: async () => heard.shift()! };
    const r = await makeVoiceTakes("v2", {}, deps);
    expect(r[0]!.checksPassed).toBe(true);
    expect(r[0]!.checks.find((c) => c.label.startsWith("words match"))!.ok).toBe(true);
    expect(r[1]!.checksPassed).toBe(false);
    expect(r[1]!.attempts).toBe(2);
    const p = await readProject("v2");
    expect(p.shots[0]!.audio!.note).toMatch(/words checked by/);
    expect(p.shots[1]!.audio!.note).toMatch(/measured checks failed: words match/);
    for (const x of r) expect((await readVoice("diego-gem")).samples.find((s) => s.file === x.file)!.approval?.status).toBe("pending_review");
  });

  it("E: the lines' VOICE DIRECTION reaches Gemini after the voice's own instruct (no fixed delivery)", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const v = await readVoice("diego-gem");
    // a changed instruct invalidates the earlier approval, so it is approved again before use
    await writeVoice(reviewVoiceProfile({ ...v, characteristics: { ...v.characteristics, instruct: "low, gravelly" } }, { decision: "approve", by: "Owner" }));
    const actor = await readActor("diego");
    await writeActor({ ...actor, references: { ...actor.references, voiceProfile: "diego-gem" } });
    await createProject({ id: "v3", displayName: "V", brandId: null, format: { durationS: 6, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "diego", voiceId: null, role: "" }], script: { lines: [{ id: "L1", narration: "Not now.", voiceDirection: "whispered, urgent" }, { id: "L2", narration: "Go.", voiceDirection: "whispered, urgent" }] }, shots: [{ id: "t1", order: 1, durationS: 3, technique: "talking", lineIds: ["L1", "L2"], refs: { characterId: "diego" } }] });
    const styles: string[] = [];
    const deps: VoiceDeps = { geminiOn: () => true, speakLocal: async () => { throw new Error("no"); }, speakGemini: async (vv, text, style) => { styles.push(style); return importTake(vv, { bytes: voiceLike(1.2), text, source: { provider: "Google Gemini TTS", license: "paid" } }); } };
    const r = await makeVoiceTakes("v3", {}, deps);
    expect(styles[0]).toBe("low, gravelly; whispered, urgent");
    expect(styles[0]).not.toMatch(/warm|friendly|unhurried/);
    expect(r[0]).toMatchObject({ direction: "whispered, urgent", directionApplied: true });
    expect((await readProject("v3")).history.at(-1)!.detail).toMatch(/direction applied: whispered, urgent/);
  });

  it("a voice changed or unapproved since it was locked stops the take; nothing else speaks", async () => {
    await seedActor("diego", { approve: true });
    await gemVoice("diego-gem");
    const { lockVoice } = await import("./voice-lock");
    const lock = lockVoice(await readVoice("diego-gem"), "Owner", "t0");
    const v = await readVoice("diego-gem");
    await writeVoice(reviewVoiceProfile({ ...v, characteristics: { ...v.characteristics, speaker: "Puck" } }, { decision: "approve", by: "Owner" }));
    const changed = await lockedVoiceRoute({ actorId: "diego", voiceId: "diego-gem", voiceLock: lock }, true);
    expect(changed.route).toBeNull();
    expect(changed.why).toMatch(/changed since it was locked/);
    const other = await lockedVoiceRoute({ actorId: "diego", voiceId: "someone-else", voiceLock: lock }, true);
    expect(other.why).toMatch(/locked voice is diego-gem/);
    await createVoice({ id: "raw", displayName: "Raw", speaker: "Kore", language: "English", engineId: "external-import", external: { provider: "Google Gemini TTS", model: "gemini-tts", license: "paid" } });
    expect((await lockedVoiceRoute({ actorId: "x", voiceId: "raw", voiceLock: null }, true)).why).toMatch(/not approved/);
  });
});

describe("voice text helpers", () => {
  it("says the brand name the way the brand profile spells it, for TTS only", () => {
    const brand = { name: "Zynava", pronunciation: "Zy-NAH-va" };
    expect(sayable("Find the best price at Zynava.", brand)).toBe("Find the best price at Zy-NAH-va.");
    expect(sayable("Zynavas aside", brand)).toBe("Zynavas aside");
    expect(sayable("Find it at Zynava.", { name: "Zynava" })).toBe("Find it at Zynava.");
    expect(sayable("Find it at Zynava.", null)).toBe("Find it at Zynava.");
  });

  it("a shot's direction is its lines' directions in order without repeats; the style keeps the voice's identity first", () => {
    const p = { script: { lines: [{ id: "a", speaker: null, narration: "x", voiceDirection: "calm" }, { id: "b", speaker: null, narration: "y", voiceDirection: "" }, { id: "c", speaker: null, narration: "z", voiceDirection: "calm" }, { id: "d", speaker: null, narration: "w", voiceDirection: "rising" }] } };
    expect(shotDirection(p, { lineIds: ["a", "b", "c", "d"] })).toBe("calm; rising");
    expect(shotDirection(p, { lineIds: ["b"] })).toBe("");
  });
});
