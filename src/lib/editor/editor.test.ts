import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { reviewShot } from "@/lib/projects/review";
import { reviewScript } from "@/lib/projects/script-review";
import type { ProjectInput } from "@/lib/projects/schema";
import { createProject, projectDir, projectFile, readProject, writeProject } from "@/lib/projects/store";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { plan, seedApprovedPlate } from "@/lib/testing/project-fixture";
import { buildEdl } from "./edl";
import { buildFfmpegArgs, escapeFilterPath } from "./ffmpeg";
import { parseProbe, parseProgress, resolveFfmpeg, resolveFfprobe } from "./media";
import { renderProject } from "./render";

vi.mock("@/lib/comfy/client", () => ({}));

const bin = (f: () => { path: string }) => {
  try {
    return f().path;
  } catch {
    return null;
  }
};
const FFMPEG = bin(resolveFfmpeg);
const FFPROBE = bin(resolveFfprobe);
const hasFfmpeg = Boolean(FFMPEG && FFPROBE);
const ff = (...args: string[]) => {
  const r = spawnSync(FFMPEG!, ["-hide_banner", "-v", "error", "-y", ...args]);
  if (r.status !== 0) throw new Error(String(r.stderr));
};

/** s1: B-roll file take (selected), s2: still-motion on an approved plate; voice on s1. */
async function seedEditProject(overrides: Partial<ProjectInput>, media: { take: Buffer; plate: Buffer; voice: Buffer }) {
  await seedApprovedPlate("plate", media.plate);
  await createProject(plan({ format: { durationS: 6.5, width: 360, height: 640, fps: 30, maxCutS: 3 }, ...overrides }));
  await mkdir(path.join(projectDir("demo"), "shots", "s1"), { recursive: true });
  await mkdir(path.join(projectDir("demo"), "audio"), { recursive: true });
  await writeFile(projectFile("demo", "shots/s1/take-1.mp4"), media.take);
  await writeFile(projectFile("demo", "audio/l1.wav"), media.voice);
  const p = await readProject("demo");
  const take = { takeId: "take-1", kind: "file" as const, id: null, file: "shots/s1/take-1.mp4", sha256: null, version: null, note: "", recipeId: null, recipeFingerprint: null, promptId: null, seed: null, experimental: false, sourceHash: null, at: "t" };
  await writeProject({
    ...p,
    shots: p.shots.map((s) =>
      s.id === "s1" ? { ...s, takes: [take], selectedTakeId: "take-1", audio: { kind: "file", id: null, file: "audio/l1.wav", sha256: null, version: null, note: "" } } : { ...s, startImage: { kind: "scene", id: "plate", file: null, sha256: null, version: null, note: "" } },
    ),
  });
}

const CUTS = { cuts: [
  { shotId: "s1", inS: 0, durationS: 2.5, zoom: [1, 1.1] as [number, number], text: "Sunlight: 100%" },
  { shotId: "s1", inS: 2.5, durationS: 1.5 },
  { shotId: "s2", inS: 0, durationS: 2.5, zoom: [1, 1.08] as [number, number] },
] };

describe("editor: EDL and the single ffmpeg pass", () => {
  useTempLibrary();
  const fake = { take: Buffer.from("video"), plate: Buffer.alloc(0), voice: Buffer.from("wav") };

  it("frame-exact cuts, voice placed at its shot's first cut, approval checks on every input", async () => {
    const { png } = await import("@/lib/testing/library-fixture");
    await seedEditProject({ edit: CUTS }, { ...fake, plate: png(360, 640, "plate") });
    const edl = await buildEdl(await readProject("demo"));
    expect(edl.cuts.map((c) => [c.startFrame, c.frames, c.inS])).toEqual([[0, 75, 0], [75, 45, 2.5], [120, 75, 0]]);
    expect(edl.totalFrames).toBe(195);
    expect(edl.audio).toHaveLength(1);
    expect(edl.audio[0]).toMatchObject({ startS: 0, inS: 0 });
    expect(edl.checks.filter((c) => !c.ok).map((c) => c.label)).toEqual(["shot s1", "shot s1"]);
    await expect(renderProject("demo")).rejects.toThrow(/Render of demo refused/);
    const dry = await renderProject("demo", { preview: true, dryRun: true });
    expect(dry.file).toBe("renders/render_v1_preview.mp4");
    const args = buildFfmpegArgs(edl, (await readProject("demo")).edit, "D:\\fonts\\a.ttf", "out.mp4");
    expect(args.filter((a) => a === "-filter_complex")).toHaveLength(1);
    expect(args.filter((a) => a === "libx264")).toHaveLength(1);
    expect(args[args.indexOf("-filter_complex") + 1]).toContain("concat=n=3:v=1:a=0[vout]");
    expect(args[args.indexOf("-filter_complex") + 1]).toContain("text='Sunlight\\: 100\\%'");
    expect(escapeFilterPath("D:\\fonts\\a.ttf")).toBe("D\\:/fonts/a.ttf");
    // A placement with a length plays only that span, faded (ambience under one cut); without one it runs to the end.
    const amb = buildFfmpegArgs({ ...edl, audio: [{ ...edl.audio[0]!, inS: 1, durationS: 2, gainDb: -18 }] }, (await readProject("demo")).edit, null, "out.mp4");
    const g = amb[amb.indexOf("-filter_complex") + 1]!;
    expect(g).toContain("atrim=start=1:end=3,asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st=1.88:d=0.12");
    expect(g).toContain("volume=-18dB");
    expect(args[args.indexOf("-filter_complex") + 1]).not.toContain("afade");
    // A two-line caption is sized by its longest line, not by the whole string.
    const edit = (await readProject("demo")).edit;
    const size = (text: string) => {
      const a = buildFfmpegArgs({ ...edl, cuts: [{ ...edl.cuts[0]!, text }] }, edit, "D:\\fonts\\a.ttf", "out.mp4");
      return Number(/fontsize=(\d+)/.exec(a[a.indexOf("-filter_complex") + 1]!)![1]);
    };
    expect(size("Find the best price\nat Zynava")).toBe(size("Find the best price"));
    expect(size("Find the best price\nat Zynava")).toBeGreaterThan(size("Find the best price at Zynava"));
  });

  it("parses ffprobe JSON and ffmpeg progress", () => {
    const info = parseProbe(JSON.stringify({ format: { duration: "6.500000", format_name: "mov,mp4,m4a,3gp,3g2,mj2" }, streams: [{ codec_type: "video", codec_name: "h264", width: 1080, height: 1920, avg_frame_rate: "24/1", nb_frames: "156", duration: "6.5", pix_fmt: "yuv420p" }, { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2, duration: "6.5" }] }));
    expect(info).toMatchObject({ durationS: 6.5, video: { width: 1080, fps: 24, frames: 156 }, audio: { sampleRate: 48000, channels: 2 } });
    expect(parseProgress("frame=10\nout_time_us=400000\nprogress=continue\nout_time_us=1250000\n")).toBe(1.25);
    expect(parseProgress("frame=1")).toBeNull();
  });

  it.skipIf(!hasFfmpeg)("golden render: synthetic bars + tone through one encode, exact frame count and duration", async () => {
    const tmp = path.join(os.tmpdir(), `edit-golden-${process.pid}`);
    await mkdir(tmp, { recursive: true });
    ff("-f", "lavfi", "-i", "testsrc2=size=544x960:rate=24:duration=5", "-pix_fmt", "yuv420p", path.join(tmp, "take.mp4"));
    ff("-f", "lavfi", "-i", "smptebars=size=1088x1920", "-frames:v", "1", path.join(tmp, "plate.png"));
    ff("-f", "lavfi", "-i", "sine=frequency=440:sample_rate=24000:duration=4", "-ac", "1", path.join(tmp, "voice.wav"));
    const media = { take: await readFile(path.join(tmp, "take.mp4")), plate: await readFile(path.join(tmp, "plate.png")), voice: await readFile(path.join(tmp, "voice.wav")) };
    await seedEditProject({ edit: { ...CUTS, cuts: CUTS.cuts.map((c) => ({ ...c, text: "" })) } }, media);
    await reviewShot("demo", "s1", { decision: "approve", by: "Owner" });
    // D15: a final render needs the owner's approval of the script
    await expect(renderProject("demo")).rejects.toThrow(/script \(pending_review\)/);
    await writeProject(reviewScript(await readProject("demo"), { decision: "approve", by: "Owner" }));
    const r = await renderProject("demo");
    expect(r.dryRun).toBe(false);
    if (r.dryRun) return;
    expect(r.render).toMatchObject({ version: 1, file: "renders/render_v1.mp4", preview: false });
    const probe = spawnSync(FFPROBE!, ["-v", "error", "-count_frames", "-show_entries", "stream=codec_type,nb_read_frames,width,height", "-show_entries", "format=duration", "-of", "json", projectFile("demo", r.render.file)]);
    const info = JSON.parse(String(probe.stdout)) as { streams: Array<{ codec_type: string; nb_read_frames?: string; width?: number }>; format: { duration: string } };
    const v = info.streams.find((s) => s.codec_type === "video")!;
    expect(Number(v.nb_read_frames)).toBe(195);
    expect(v.width).toBe(360);
    expect(info.streams.some((s) => s.codec_type === "audio")).toBe(true);
    expect(Math.abs(Number(info.format.duration) - 6.5)).toBeLessThan(0.1);
    expect(r.render.validation?.checks.filter((c) => !c.ok)).toEqual([]);
    await expect(renderProject("demo")).resolves.toMatchObject({ render: { version: 2 } });
  }, 120_000);
});
