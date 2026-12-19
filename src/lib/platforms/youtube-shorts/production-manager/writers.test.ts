import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide, pendingApproval } from "@/lib/quality/approval";
import { sha256 } from "@/lib/media/hash";
import { reviewProp } from "@/lib/library/asset-review";
import { propsRoot } from "@/lib/library/prop-refs";
import { reviewSharedStartImage } from "@/lib/projects/review";
import { plan } from "@/lib/testing/project-fixture";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { acceptResource } from "./resources";
import { handToMotion } from "./handoff";
import { createProject, projectFile, readProject, updateLocked } from "@/lib/projects/store";

describe("production writers re-read inside the project lock", () => {
  useTempLibrary();

  it("keeps a newer project change when a prop is accepted", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    const propDir = path.join(propsRoot(), "glass-jar");
    await mkdir(propDir, { recursive: true });
    await writeFile(path.join(propDir, "ref_v1.png"), png());
    await writeFile(path.join(propDir, "prop.json"), JSON.stringify({ name: "Glass jar", file: "ref_v1.png", approval: pendingApproval() }));
    await reviewProp("glass-jar", { decision: "approved", by: "Owner" });
    const saved = await acceptResource("demo", { kind: "prop", id: "glass-jar", shotIds: ["s01"], visualRevision: "rev-a" }, {
      afterRead: async () => { await updateLocked("demo", (project) => ({ ...project, displayName: "kept-marker" })); },
    });
    expect(saved.displayName).toBe("kept-marker");
    expect(saved.continuity.props.some((item) => item.id === "glass-jar")).toBe(true);
    expect(saved.shots.find((shot) => shot.id === "s01")?.lock.props).toContain("glass-jar");
  });

  it("keeps a newer project change when a shared still is reviewed", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    const bytes = png(32, 32, "shared");
    const hash = sha256(bytes);
    await mkdir(path.dirname(projectFile("demo", "stills/shared.png")), { recursive: true });
    await writeFile(projectFile("demo", "stills/shared.png"), bytes);
    const image = { kind: "file" as const, id: null, file: "stills/shared.png", sha256: hash, version: 1, note: "visual:rev-a" };
    await updateLocked("demo", (project) => ({
      ...project,
      shots: project.shots.map((shot) => shot.id === "s01" || shot.id === "s02" ? { ...shot, startImage: image } : shot),
    }));
    const reviewed = await reviewSharedStartImage("demo", ["s01", "s02"], { decision: "approve", by: "Owner" }, "2026-12-18T00:00:00.000Z", {
      afterRead: async () => { await updateLocked("demo", (project) => ({ ...project, displayName: "kept-review" })); },
    });
    expect(reviewed.displayName).toBe("kept-review");
    expect(reviewed.shots.filter((shot) => shot.id === "s01" || shot.id === "s02").every((shot) => shot.imageApproval.status === "approved")).toBe(true);
    expect((await readProject("demo")).displayName).toBe("kept-review");
  });

  it("keeps a newer project change when motion is handed", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    const bytes = png(32, 32, "motion");
    const hash = sha256(bytes);
    await mkdir(path.dirname(projectFile("demo", "stills/motion.png")), { recursive: true });
    await writeFile(projectFile("demo", "stills/motion.png"), bytes);
    await updateLocked("demo", (project) => ({
      ...project,
      shots: project.shots.map((shot) => shot.id === "s01" ? {
        ...shot,
        startImage: { kind: "file" as const, id: null, file: "stills/motion.png", sha256: hash, version: 1, note: "visual:rev-a" },
        imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": hash }, at: "2026-12-18T00:00:00.000Z" }),
      } : shot),
    }));
    const handed = await handToMotion("demo", [{ shotIds: ["s01"], stillOrMotion: "motion", intent: "The jar turns." }], "rev-a", {
      afterRead: async () => { await updateLocked("demo", (project) => ({ ...project, displayName: "kept-motion" })); },
    });
    const saved = await readProject("demo");
    expect(handed.handed).toEqual(["s01"]);
    expect(saved.displayName).toBe("kept-motion");
    expect(saved.shots[0]?.technique).toBe("broll-i2v");
  });
});
