import { describe, expect, it, vi } from "vitest";
import { seedActor, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { createProject, readProject, writeProject } from "./store";
import { addMissingShots, linesFromText, saveStory, scriptText } from "./story";
import { applyCast, castOf, setCast } from "./cast";
import { writeActor } from "@/lib/actors/store";

vi.mock("@/lib/comfy/client", () => ({}));

describe("story text", () => {
  it("keeps ids for unchanged lines and gives new lines new ids", () => {
    const old = [{ id: "L1", narration: "One.", speaker: null, voiceDirection: "calm" }, { id: "L2", narration: "Two.", speaker: null, voiceDirection: "" }];
    const next = linesFromText("One.\n\nTwo changed.\nThree.", old);
    expect(next.map((l) => [l.id, l.narration])).toEqual([["L1", "One."], ["L2", "Two changed."], ["L3", "Three."]]);
    expect(next[0]!.voiceDirection).toBe("calm");
    expect(scriptText(next)).toBe("One.\nTwo changed.\nThree.");
  });
});

describe("saveStory and addMissingShots", () => {
  useTempLibrary();
  it("saves the script, resets script approval, and adds one quick shot per uncovered line", async () => {
    await createProject(plan());
    const p = await saveStory("demo", { topic: "Vitamin D", hook: "Do you make it?", script: "Hello.\nA second line about sunlight.", notes: "short" });
    expect(p.brief.topic).toBe("Vitamin D");
    expect(p.script.lines.map((l) => l.narration)).toEqual(["Hello.", "A second line about sunlight."]);
    expect(p.script.approval.status).toBe("pending_review");
    expect((await saveStory("demo", { script: "Hello.\nA second line about sunlight." })).history.length).toBe(p.history.length); // no change, no history
    const { project, added } = await addMissingShots("demo");
    expect(added).toHaveLength(1);
    const shot = project.shots.find((s) => s.id === added[0])!;
    expect(shot).toMatchObject({ technique: "still-motion", lineIds: [p.script.lines[1]!.id] });
    expect(shot.recipe?.id).toBe("z-image-turbo-portrait");
    expect((await addMissingShots("demo")).added).toEqual([]); // idempotent
  });
});

describe("cast", () => {
  useTempLibrary();
  it("fills empty actor and voice on talking shots, never overrides a shot's own actor", async () => {
    await seedActor("lead");
    await seedActor("other");
    await seedVoice("lead-voice");
    await createProject(plan());
    const p0 = await readProject("demo");
    const talking = (id: string, order: number, actor: string | null) => ({ ...p0.shots[0]!, id, order, technique: "talking" as const, refs: { ...p0.shots[0]!.refs, characterId: actor, voiceId: null } });
    await writeProject({ ...p0, shots: [...p0.shots, talking("t1", 3, null), talking("t2", 4, "other")] });
    expect(castOf(await readProject("demo"))).toEqual([{ actorId: "other", voiceId: null, role: "", character: { name: "", description: "" }, voiceLock: null }]); // derived when no cast is set
    const { project, changed } = await setCast("demo", [{ actorId: "lead", voiceId: "lead-voice" }]);
    expect(changed).toEqual(["t1"]);
    expect(project.shots.find((s) => s.id === "t1")!.refs).toMatchObject({ characterId: "lead", voiceId: "lead-voice" });
    expect(project.shots.find((s) => s.id === "t2")!.refs.characterId).toBe("other");
    expect(applyCast(project).changed).toEqual([]);
    await expect(setCast("demo", [{ actorId: "lead" }, { actorId: "lead" }])).rejects.toThrow(/once/);
    await expect(setCast("demo", [{ actorId: "nobody" }])).rejects.toThrow(/not found/);
  });

  it("locks each character's voice; a different voice needs a named person and a reason, kept in history", async () => {
    await seedActor("lead");
    await seedVoice("lead-voice");
    await seedVoice("second-voice");
    await createProject(plan());
    const first = await setCast("demo", [{ actorId: "lead", voiceId: "lead-voice", character: { name: "Dr. Ana Ruiz", description: "a fictional pharmacist" } }], { by: "Owner" });
    const lead = first.project.cast[0]!;
    expect(lead.voiceLock).toMatchObject({ voiceId: "lead-voice", by: "Owner", speaker: "provider-voice-a" });
    expect(lead.character.name).toBe("Dr. Ana Ruiz");
    // setting the cast again without naming a voice keeps the locked one
    expect((await setCast("demo", [{ actorId: "lead" }])).project.cast[0]!.voiceLock!.voiceId).toBe("lead-voice");
    await expect(setCast("demo", [{ actorId: "lead", voiceId: "second-voice" }])).rejects.toThrow(/locked voice lead-voice/);
    const changed = await setCast("demo", [{ actorId: "lead", voiceId: "second-voice" }], { voiceChange: { by: "Owner", reason: "a younger sound for this story" } });
    expect(changed.project.cast[0]!.voiceLock!.voiceId).toBe("second-voice");
    expect(changed.project.history.map((h) => h.event)).toEqual(expect.arrayContaining(["voice_changed", "voice_locked"]));
    expect(changed.project.history.find((h) => h.event === "voice_changed")!.detail).toMatch(/lead-voice -> second-voice by Owner: a younger sound/);
  });

  it("refuses two characters with one voice, and an actor's never-pair list", async () => {
    await seedActor("lead");
    const b = await seedActor("twin");
    await seedVoice("lead-voice");
    await createProject(plan());
    await seedVoice("twin-voice");
    await expect(setCast("demo", [{ actorId: "lead", voiceId: "lead-voice" }, { actorId: "twin", voiceId: "lead-voice" }])).rejects.toThrow(/share one voice/);
    // two profiles of the same provider speaker are one voice to the audience
    await expect(setCast("demo", [{ actorId: "lead", voiceId: "lead-voice" }, { actorId: "twin", voiceId: "twin-voice" }])).rejects.toThrow(/same test-provider speaker "provider-voice-a"/);
    await writeActor({ ...b, doNotPairWith: [{ actorId: "lead", reason: "same face shape; viewers confuse them" }] });
    await expect(setCast("demo", [{ actorId: "lead" }, { actorId: "twin" }])).rejects.toThrow(/cannot be cast with lead: same face shape/);
  });
});
