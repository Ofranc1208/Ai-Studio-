/**
 * Render a project's edit to MP4 with one ffmpeg run. Refuses unapproved or
 * changed inputs unless it is a preview (previews are recorded as such).
 * Renders are versioned and never overwritten.
 */
import { spawn } from "node:child_process";
import { access, rename } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256File } from "@/lib/media/hash";
import { enforceGate } from "@/lib/quality/approval";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { buildEdl } from "./edl";
import { buildFfmpegArgs } from "./ffmpeg";

const TIMEOUT_MS = 15 * 60_000;

/** ffmpeg executable: STUDIO_FFMPEG, or "ffmpeg" on PATH. */
export function ffmpegBinary(): string {
  return process.env.STUDIO_FFMPEG?.trim() || "ffmpeg";
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegBinary(), args, { windowsHide: true });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new StudioError("timeout", "ffmpeg render timed out."));
    }, TIMEOUT_MS);
    child.stderr.on("data", (c) => (stderr += String(c)));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new StudioError("unknown", `Could not start ffmpeg (${ffmpegBinary()}): ${e.message}. Set STUDIO_FFMPEG to its path.`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new StudioError("unknown", `ffmpeg exited ${code}: ${stderr.slice(-800)}`));
    });
  });
}

export async function renderProject(id: string, opts: { preview?: boolean; dryRun?: boolean } = {}) {
  const p = await readProject(id);
  const edl = await buildEdl(p);
  if (!edl.cuts.length) throw new StudioError("validation", `Project ${id} has nothing to render.`);
  const gate = enforceGate(`Render of ${id}`, edl.checks, { experimental: opts.preview });
  const version = p.renders.length + 1;
  const file = `renders/render_v${version}${gate.experimental ? "_preview" : ""}.mp4`;
  const edlFile = file.replace(/\.mp4$/, ".edl.json");
  const fontPath = p.edit.fontFile ? (path.isAbsolute(p.edit.fontFile) ? p.edit.fontFile : projectFile(id, p.edit.fontFile)) : null;
  const out = projectFile(id, file);
  const tmp = out.replace(/\.mp4$/, ".partial.mp4");
  const args = buildFfmpegArgs(edl, p.edit, fontPath, tmp);
  if (opts.dryRun) return { dryRun: true as const, file, unapproved: gate.unapproved, edl, ffmpeg: [ffmpegBinary(), ...args] };
  try {
    await access(out);
    throw new StudioError("validation", `${file} already exists; renders are never overwritten.`);
  } catch (e) {
    if (e instanceof StudioError) throw e;
  }
  await writeJsonAtomic(projectFile(id, edlFile), { edl, unapproved: gate.unapproved, ffmpeg: [ffmpegBinary(), ...args] });
  await runFfmpeg(args);
  await rename(tmp, out);
  const at = new Date().toISOString();
  const record = { version, file, sha256: await sha256File(out), at, preview: gate.experimental, edlFile };
  const project = await writeProject({ ...p, renders: [...p.renders, record], history: [...p.history, { at, event: "rendered", detail: `${file}${gate.experimental ? " (preview)" : ""}` }], updatedAt: at });
  return { dryRun: false as const, render: record, unapproved: gate.unapproved, project };
}
