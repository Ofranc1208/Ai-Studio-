import { describe, expect, it } from "vitest";
import { addAngleVersion, reviewAngle } from "@/lib/actors/angles";
import { readActor, writeActor } from "@/lib/actors/store";
import { createProject, readProject } from "@/lib/projects/store";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { availableReferences } from "./references";
import type { ResolvedShot } from "./resolve";

const person = (actorId: string, name: string, lead: boolean) => ({ actorId, name, identity: "", lead, wardrobe: { value: "", from: "none" as const }, wardrobeItem: null, appearance: "", position: "" });

describe("references from the real actor library (temp)", () => {
  useTempLibrary();

  async function setup() {
    await seedActor("ana", { approve: true });
    await seedActor("ben", { approve: true });
    for (const id of ["ana", "ben"]) {
      await addAngleVersion(id, "front", { bytes: png(720, 1280, `${id}-front`), ext: ".png" }, { prompt: "test" });
      await reviewAngle(id, "front", { decision: "approve", by: "Owner" });
    }
    await createProject(plan());
    const p = await readProject("demo");
    const shot = { ...p.shots[0]!, refs: { ...p.shots[0]!.refs, characterId: "ana" } };
    const r = { cast: [person("ana", "Ana", true), person("ben", "Ben", false)], props: [], location: null, actorLock: true } as unknown as ResolvedShot;
    return { p, shot, r };
  }

  it("offers approved angles of every person in frame, each under its own actor id", async () => {
    const { p, shot, r } = await setup();
    const c = await availableReferences(p, shot, r, { actors: [await readActor("ana"), await readActor("ben")], locations: [] });
    expect(c.map((x) => `${x.source}:${x.id}`)).toEqual(expect.arrayContaining(["actor-master:ana", "actor-master:ben", "actor-angle:ana:front", "actor-angle:ben:front"]));
  });

  it("never offers a reference with an avoid-use limitation, nor a master only an automated check approved", async () => {
    const { p, shot, r } = await setup();
    const ben = await readActor("ben");
    await writeActor({ ...ben, limitations: [{ ref: "angle:front", kind: "defect", note: "extra finger", avoidUse: true }] });
    const ana = await readActor("ana");
    await writeActor({ ...ana, approval: { ...ana.approval, by: "Studio auto-check", authority: "automated" } });
    const c = await availableReferences(p, shot, r, { actors: [await readActor("ana"), await readActor("ben")], locations: [] });
    const ids = c.map((x) => `${x.source}:${x.id}`);
    expect(ids).toContain("actor-master:ben");
    expect(ids).not.toContain("actor-angle:ben:front");
    expect(ids).not.toContain("actor-master:ana");
    expect(ids).not.toContain("actor-angle:ana:front");
  });
});
