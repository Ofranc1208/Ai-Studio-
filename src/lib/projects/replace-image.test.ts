import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { resolveFfmpeg, runProcess } from "@/lib/editor/media";
import { flipImage, imageDims, sniffImage } from "@/lib/media/normalize";
import { readScene } from "@/lib/scenes/store";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { projectFile, createProject, readProject, writeProject } from "./store";
import { patchShot } from "./edit-shot";
import { reviewShot } from "./review";
import { shotStatus } from "./progress";
import { findShot } from "./shots";
import { replaceShotImage, targetSize } from "./replace-image";

vi.mock("@/lib/comfy/client", () => ({}));

let hasFfmpeg = true;
try { resolveFfmpeg(); } catch { hasFfmpeg = false; }

/** A real image made by ffmpeg (the fixture png() has no pixel data). */
async function realImage(ext: "png" | "jpg" | "webp", w: number, h: number, color = "red"): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "img-"));
  try {
    const f = path.join(dir, `x.${ext}`);
    const r = await runProcess(resolveFfmpeg().path, ["-y", "-v", "error", "-f", "lavfi", "-i", `color=c=${color}:s=${w}x${h}`, "-frames:v", "1", f], 30_000);
    if (r.code !== 0) throw new Error(r.stderr);
    return await readFile(f);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("replace image", () => {
  useTempLibrary();

  it("sniffs formats and reads sizes (png, webp)", async () => {
    expect(sniffImage(png())).toBe("png");
    expect(sniffImage(Buffer.from("hello world, not an image"))).toBeNull();
    if (!hasFfmpeg) return;
    const w = await realImage("webp", 200, 100);
    expect([sniffImage(w), imageDims(w)]).toEqual(["webp", { width: 200, height: 100 }]);
  });

  it.skipIf(!hasFfmpeg)("mirrors an image and keeps its size", async () => {
    const f = await flipImage(await realImage("jpg", 64, 128));
    expect([sniffImage(f), imageDims(f)]).toEqual(["png", { width: 64, height: 128 }]);
  });

  it.skipIf(!hasFfmpeg)("a file-image shot gets a new version; the old image stays; approval, then clips, go stale", async () => {
    await createProject(plan());
    const p0 = await readProject("demo");
    const first = await realImage("png", 1088, 1920, "blue");
    const rel = "stills/a.png";
    await writeFile(projectFile("demo", rel), first).catch(async () => {
      const { mkdir } = await import("node:fs/promises");
      await mkdir(path.dirname(projectFile("demo", rel)), { recursive: true });
      await writeFile(projectFile("demo", rel), first);
    });
    await writeProject({ ...p0, shots: p0.shots.map((s) => (s.id === "s2" ? { ...s, technique: "still-motion" as const, recipe: null, startImage: { kind: "file", id: null, file: rel, sha256: null, version: null, note: "" } } : s)) });
    const approved = await reviewShot("demo", "s2", { decision: "approve", by: "Owner", target: "image" });
    expect(await shotStatus(approved, findShot(approved, "s2"))).toMatchObject({ image: "approved", ready: true });

    const jpg = await realImage("jpg", 800, 800, "green"); // square -> must be cropped to 9:16
    const r = await replaceShotImage("demo", "s2", { kind: "upload", bytes: jpg, name: "mine.jpg" });
    const s2 = findShot(r.project, "s2");
    expect(r.target).toEqual({ width: 1088, height: 1920 });
    expect(r.cropped).toBeGreaterThan(0.4);
    expect(r.upscaled).toBe(true);
    expect(s2.candidates.map((c) => [c.takeId, c.source ?? null])).toEqual([["cand-1", null], ["cand-2", "upload"]]);
    expect(s2.startImage?.file).toMatch(/^stills\/uploads\/s2-/);
    expect(s2.candidates[0]!.file).toBe(rel); // old image kept
    const dims = imageDims(await readFile(projectFile("demo", s2.startImage!.file!)));
    expect(dims).toEqual({ width: 1088, height: 1920 });
    expect(await shotStatus(r.project, s2)).toMatchObject({ image: "draft", ready: false }); // approval does not carry over
  });

  it.skipIf(!hasFfmpeg)("a scene shot gets the next scene version and keeps the earlier ones; webp works; bad input is refused", async () => {
    await createProject(plan());
    await patchShot("demo", "s2", { recipe: { id: "z-image-turbo-portrait", inputs: {} } });
    const webp = await realImage("webp", 1088, 1920, "red");
    const r1 = await replaceShotImage("demo", "s2", { kind: "upload", bytes: webp, name: "a.webp" });
    const s2 = findShot(r1.project, "s2");
    expect(s2.startImage).toMatchObject({ kind: "scene", id: "demo-s2" });
    expect(s2.candidates.at(-1)).toMatchObject({ kind: "scene", version: 1, source: "upload" });
    const r2 = await replaceShotImage("demo", "s2", { kind: "upload", bytes: await realImage("png", 600, 1000, "yellow"), name: "b.png" });
    const scene = await readScene("demo-s2");
    expect([scene.version, scene.approval.status, scene.generation.settings.source]).toEqual([2, "pending_review", "upload"]);
    expect(findShot(r2.project, "s2").candidates.map((c) => c.version)).toEqual([1, 2]);
    await expect(replaceShotImage("demo", "s2", { kind: "upload", bytes: Buffer.from("not an image at all, sorry"), name: "x.png" })).rejects.toThrow(/PNG, JPG or WEBP/);
  });

  it("target size: recipe width/height, else the frame rounded up to multiples of 32", async () => {
    await createProject(plan());
    const p = await readProject("demo");
    expect(targetSize(p, p.shots[0]!)).toEqual({ width: 1088, height: 1920 });
    expect(targetSize(p, { ...p.shots[0]!, recipe: { id: "x", inputs: { width: 720, height: 1280 } } })).toEqual({ width: 720, height: 1280 });
  });
});
