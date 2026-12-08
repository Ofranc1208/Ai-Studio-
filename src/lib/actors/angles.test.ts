import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { addAngleVersion, angleStatus, generateAngle, missingAngles, reviewAngle, setAngleVersion } from "./angles";
import { setActorSample } from "./sample";
import { actorDir, readActor, updateActorText, updateCasting } from "./store";
import { ANGLE_PROMPTS } from "./angles";
import { ActorSchema } from "./schema";

vi.mock("@/lib/comfy/client", () => ({}));

describe("actor reference set", () => {
  useTempLibrary();

  it("dry run previews the graph from the master only and writes nothing", async () => {
    await seedActor("a1");
    const r = await generateAngle("a1", { angle: "profile", dryRun: true });
    expect(r).toMatchObject({ dryRun: true, angle: "profile", master: "master_portrait.png", recipe: { id: "qwen-image-edit-2511-reference" } });
    expect(Object.keys((await readActor("a1")).angles)).toEqual([]);
    expect(missingAngles(await readActor("a1"))).toEqual(["front", "threeQuarterLeft", "threeQuarterRight", "profile", "back", "fullBody", "fullBodyLeft", "fullBodyRight"]);
  });

  it("versions never overwrite; approval pins the file; a new master makes angles stale", async () => {
    await seedActor("a2");
    await addAngleVersion("a2", "back", { bytes: png(64, 64, "b1"), ext: ".png" }, {});
    await addAngleVersion("a2", "back", { bytes: png(64, 64, "b2"), ext: ".png" }, {});
    let actor = await readActor("a2");
    expect(actor.angles.back!.versions.map((v) => v.file)).toEqual(["angle_back_v1.png", "angle_back_v2.png"]);
    expect((await angleStatus(actor, "back")).state).toBe("pending");
    actor = await reviewAngle("a2", "back", { decision: "approve", by: "Owner" });
    expect((await angleStatus(actor, "back")).state).toBe("approved");
    actor = await setAngleVersion("a2", "back", 1);
    expect((await angleStatus(actor, "back"))).toMatchObject({ state: "pending", version: 1 }); // switching resets approval
    await expect(setAngleVersion("a2", "back", 9)).rejects.toThrow(/no version/);
    actor = await reviewAngle("a2", "back", { decision: "approve", by: "Owner" });
    await writeFile(path.join(actorDir("a2"), "master_portrait.png"), png(720, 1280, "changed"));
    expect((await angleStatus(await readActor("a2"), "back")).state).toBe("stale");
    await expect(reviewAngle("a2", "back", { decision: "approve", by: "Owner" })).rejects.toThrow(/Regenerate/);
  });

  it("stores a sample clip only if it is an mp4, as a new file each time", async () => {
    await seedActor("a3");
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(32)]);
    expect((await setActorSample("a3", mp4)).sample?.file).toBe("sample_v1.mp4");
    expect((await setActorSample("a3", mp4)).sample?.file).toBe("sample_v2.mp4");
    await expect(setActorSample("a3", Buffer.from("not a video at all, sorry"))).rejects.toThrow(/MP4/);
  });

  it("full-body side angles exist, ask for opposite sides, and dry-run from the master", async () => {
    await seedActor("a4");
    expect(ANGLE_PROMPTS.fullBodyLeft).toMatch(/facing LEFT.*left edge of the frame/);
    expect(ANGLE_PROMPTS.fullBodyRight).toMatch(/facing RIGHT.*right edge of the frame/);
    const r = await generateAngle("a4", { angle: "fullBodyRight", dryRun: true });
    expect(r).toMatchObject({ dryRun: true, master: "master_portrait.png", mirrored: false });
    const l = await generateAngle("a4", { angle: "fullBodyLeft", dryRun: true });
    expect(l).toMatchObject({ mirrored: true, prompt: ANGLE_PROMPTS.fullBodyRight }); // left = mirrored master + right-side prompt, mirrored back
  });

  it("stores casting notes and old actor files without them still parse", async () => {
    await seedActor("a5");
    const a = await updateCasting("a5", { goodFor: "warm health explainer", tags: ["health", "presenter"], voice: { provider: "Google Gemini TTS", voice: "Sulafat", style: "warm", note: "" } });
    expect(a.casting).toMatchObject({ goodFor: "warm health explainer", tags: ["health", "presenter"], voice: { voice: "Sulafat" } });
    expect((await updateCasting("a5", { ageRange: "30s" })).casting.goodFor).toBe("warm health explainer");
    const { casting: _c, ...old } = a;
    expect((await updateActorText("a5", { displayName: "Lucía Moreno" })).displayName).toBe("Lucía Moreno");
    expect(ActorSchema.parse(old).casting).toEqual({ goodFor: "", tags: [], ethnicity: "", ageRange: "", gender: "", bio: "", vibe: "", bestFormats: [], why: "", howToUse: "", avoid: "", bestSettings: [], categories: [], profile: { height: "", body: "", hair: "", eyes: "", skin: "", style: "", occupation: "" }, promptIdentity: "", voice: null });
  });
});
