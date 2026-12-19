import { describe, expect, it, vi } from "vitest";
import { seedActor, seedVoice, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { createProject, readProject, writeProject } from "./store";
import { addMissingShots, linesFromText, saveStory, scriptText } from "./story";
import { applyCast, castOf, setCast } from "./cast";

vi.mock("@/lib/comfy/client", () => ({}));

describe("story text", () => {
  it("keeps ids for unchanged lines and gives new lines new ids", () => {
    const old = [{ id: "L1", narration: "One.", speaker: null, voiceDirection: "calm", authorizationIds: [] }, { id: "L2", narration: "Two.", speaker: null, voiceDirection: "", authorizationIds: [] }];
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
    expect(castOf(await readProject("demo"))).toEqual([{ actorId: "other", voiceId: null, role: "" }]); // derived when no cast is set
    const { project, changed } = await setCast("demo", [{ actorId: "lead", voiceId: "lead-voice" }]);
    expect(changed).toEqual(["t1"]);
    expect(project.shots.find((s) => s.id === "t1")!.refs).toMatchObject({ characterId: "lead", voiceId: "lead-voice" });
    expect(project.shots.find((s) => s.id === "t2")!.refs.characterId).toBe("other");
    expect(applyCast(project).changed).toEqual([]);
    const quiet = await setCast("demo", [{ actorId: "lead" }], new Date().toISOString(), { apply: false });
    expect(quiet.changed).toEqual([]);
    expect(quiet.project.shots.find((shot) => shot.id === "t1")!.refs.characterId).toBe("lead");
    await writeProject({ ...quiet.project, shots: quiet.project.shots.map((shot) => shot.id === "t1" ? { ...shot, refs: { ...shot.refs, characterId: null, voiceId: null } } : shot) });
    const unfilled = await setCast("demo", [{ actorId: "lead" }], new Date().toISOString(), { apply: false });
    expect(unfilled.project.shots.find((shot) => shot.id === "t1")!.refs.characterId).toBeNull();
    await expect(setCast("demo", [{ actorId: "lead" }, { actorId: "lead" }])).rejects.toThrow(/once/);
    await expect(setCast("demo", [{ actorId: "nobody" }])).rejects.toThrow(/not found/);
  });
});
