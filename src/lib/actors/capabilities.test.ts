import { describe, expect, it } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { addAngleVersion, reviewAngle } from "./angles";
import { actorBrief, actorCapabilities } from "./capabilities";
import { readActor, writeActor } from "./store";

describe("actor evidence levels", () => {
  useTempLibrary();

  const level = async (id: string, ref: string) => (await actorCapabilities(await readActor(id))).find((c) => c.ref === ref);

  it("untested until a reference exists; still once a person approves it; failed when a person rejects it", async () => {
    await seedActor("ana", { approve: true });
    expect((await level("ana", "angle:front"))!.level).toBe("untested");
    expect((await level("ana", "sample"))!.level).toBe("untested");
    await addAngleVersion("ana", "front", { bytes: png(720, 1280, "f"), ext: ".png" }, { prompt: "t" });
    expect((await level("ana", "angle:front"))!.level).toBe("provisional");
    await reviewAngle("ana", "front", { decision: "approve", by: "Owner" });
    expect((await level("ana", "angle:front"))!.level).toBe("still");
    await addAngleVersion("ana", "profile", { bytes: png(720, 1280, "p"), ext: ".png" }, { prompt: "t" });
    await reviewAngle("ana", "profile", { decision: "reject", by: "Owner" });
    expect((await level("ana", "angle:profile"))!.level).toBe("failed");
  });

  it("an avoid-use limitation overrides an approval, and the note travels with it", async () => {
    await seedActor("ben", { approve: true });
    await addAngleVersion("ben", "front", { bytes: png(720, 1280, "f"), ext: ".png" }, { prompt: "t" });
    await reviewAngle("ben", "front", { decision: "approve", by: "Owner" });
    const ben = await readActor("ben");
    await writeActor({ ...ben, limitations: [{ ref: "angle:front", kind: "identity-drift", note: "jaw drifts", avoidUse: true }, { ref: "angle:back", kind: "identity-drift", note: "hair darker", avoidUse: false }] });
    expect(await level("ben", "angle:front")).toMatchObject({ level: "limitation", note: "jaw drifts" });
    expect(await level("ben", "angle:back")).toMatchObject({ level: "untested", note: "hair darker" });
  });

  it("the casting brief states evidence and limitations, never a personality", async () => {
    const a = await seedActor("cara", { approve: true });
    const caps = await actorCapabilities(a);
    const brief = actorBrief({ ...a, limitations: [{ ref: "identity", kind: "record-mismatch", note: "reads older than recorded", avoidUse: false }] }, caps, null);
    expect(brief).toMatch(/reads older than recorded/);
    expect(brief).not.toMatch(/personality|bio|vibe/i);
  });
});
