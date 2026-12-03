import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { elementsLine, locationBrief } from "./brief";
import { listLocations, locationsRoot, readLocation, updateLocation } from "./store";

describe("locations library", () => {
  useTempLibrary();

  async function seed(id: string) {
    const dir = path.join(locationsRoot(), id, "cinematic");
    await mkdir(dir, { recursive: true });
    for (const f of [`${id}_master_wide_v1.png`, `${id}_side_v1.png`, `${id}_side_v2.png`, `${id}_front_v1.png`]) await writeFile(path.join(dir, f), png(1088, 1920, f));
    await writeFile(path.join(dir, `${id}_side_v2.json`), JSON.stringify({ approval: { status: "approved" } }));
    await writeFile(path.join(locationsRoot(), id, "location.json"), JSON.stringify({ id, displayName: "Home Office", category: "Home", mood: "calm", goodFor: ["finance tips"], bestFormats: ["explainer"], lighting: "window sun", layoutNote: "desk centre" }));
  }

  it("lists current plates in angle order, newest version per angle, with their status", async () => {
    await seed("home-office");
    const [l] = await listLocations();
    expect(l!.profile.displayName).toBe("Home Office");
    expect(l!.plates.map((p) => [p.angle, p.version, p.status])).toEqual([["master_wide", 1, "pending_review"], ["front", 1, "pending_review"], ["side", 2, "approved"]]);
  });

  it("skips folders without cinematic plates", async () => {
    await mkdir(path.join(locationsRoot(), "empty-place"), { recursive: true });
    expect(await listLocations()).toEqual([]);
  });

  it("saves elements without touching plates and puts them in the brief", async () => {
    await seed("home-office");
    await updateLocation("home-office", { elements: { props: ["laptop", "plant"], timeOfDay: "golden hour", extraDressing: "a vase of tulips" } });
    const l = await readLocation("home-office");
    expect(l.profile.elements).toMatchObject({ props: ["laptop", "plant"], timeOfDay: "golden hour", weather: "" });
    expect(l.plates).toHaveLength(3);
    const brief = locationBrief(l);
    expect(brief).toContain("time of day: golden hour");
    expect(brief).toContain("props in the set: laptop, plant");
    expect(brief).toContain("Good for: finance tips");
    expect(elementsLine(l.profile.elements)).toMatch(/^Add to the set:/);
  });

  it("adds nothing to the prompt when no elements were set", async () => {
    await seed("home-office");
    expect(elementsLine((await readLocation("home-office")).profile.elements)).toBe("");
  });
  it("keeps why-it-works, brand fit, angle guide and watch-outs and puts them in the brief (only for angles that exist)", async () => {
    await seed("home-office");
    const file = path.join(locationsRoot(), "home-office", "location.json");
    await writeFile(file, JSON.stringify({ id: "home-office", displayName: "Home Office", category: "Home", mood: "calm", goodFor: ["finance tips"], bestFormats: ["explainer"], lighting: "window sun", layoutNote: "desk centre", whyItWorks: "Sun stripe against teal shadow.", brandFit: ["Zynava: savings"], angleGuide: { wide: "opener", front: "talk to camera", reverse: "cutaway" }, watchOut: "Keep sun on the left." }));
    await updateLocation("home-office", { mood: "focused" });
    const l = await readLocation("home-office");
    expect(l.profile.angleGuide.front).toBe("talk to camera");
    const brief = locationBrief(l);
    expect(brief).toContain("Why it works: Sun stripe");
    expect(brief).toContain("Brand fit: Zynava: savings.");
    expect(brief).toContain("Front, straight on = talk to camera");
    expect(brief).toContain("Wide (master) = opener");
    expect(brief).not.toContain("cutaway");
    expect(brief).toContain("Watch out: Keep sun on the left.");
  });  it("does not offer a rejected plate (it stays on disk)", async () => {
    await seed("home-office");
    const dir = path.join(locationsRoot(), "home-office", "cinematic");
    await writeFile(path.join(dir, "home-office_front_v1.json"), JSON.stringify({ approval: { status: "rejected" } }));
    expect((await readLocation("home-office")).plates.map((p) => p.angle)).toEqual(["master_wide", "side"]);
  });
});

