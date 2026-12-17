/**
 * Render a project's edit to MP4 with one ffmpeg run. Refuses unapproved or
 * changed inputs unless it is a preview (previews are recorded as such).
 * Inputs are probed first; the output is probed, decoded and measured, and
 * the result is stored with the render. Renders are versioned and never
 * overwritten.
 */
import { access, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256File } from "@/lib/media/hash";
import { renderInputsHash } from "@/lib/production/contract";
import { enforceGate, type GateCheck } from "@/lib/quality/approval";
import type { Project } from "@/lib/projects/schema";
import { claimChecks, scriptChecks } from "@/lib/projects/script-review";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { refreshShortsBrief } from "@/lib/platforms/youtube-shorts/head-of-story/freshness";
import { shortsStoryChecks } from "@/lib/platforms/youtube-shorts/head-of-story/story";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { buildEdl, type Edl } from "./edl";
import { buildFfmpegArgs } from "./ffmpeg";
import { decodeCheck, measureLoudness, parseProgress, probeMedia, resolveFfmpeg, runProcess, systemFont, type MediaInfo } from "./media";

const TIMEOUT_MS = 15 * 60_000;

export type RenderProgress = { file: string; outS: number; totalS: number; startedAt: string; state: "running" | "done" | "failed"; error?: string };
const progress = new Map<string, RenderProgress>();
export const renderProgress = (id: string) => progress.get(id) ?? null;

type Check = { label: string; ok: boolean; detail: string };

/** Probe every input; video cuts must have a video stream and cover their window. */
async function preflight(edl: Edl): Promise<Check[]> {
  const checks: Check[] = [];
  for (const c of edl.cuts) {
    if (c.isImage) continue;
    const info = await probeMedia(c.path);
    const need = c.inS + c.frames / edl.fps;
    const have = info.video?.durationS ?? info.durationS ?? 0;
    checks.push({ label: `cut ${c.index} ${c.shotId}`, ok: Boolean(info.video) && have + 1 / edl.fps >= need, detail: `${info.video ? `${info.video.width}x${info.video.height}@${info.video.fps}` : "no video"}, ${have.toFixed(3)}s available, ${need.toFixed(3)}s needed` });
  }
  return checks;
}

/** Output checks against the EDL: container, codecs, size, fps, duration, audio, decode, loudness. */
export function validateOutput(edl: Edl, info: MediaInfo, decode: { ok: boolean; error: string | null }, loud: { integratedLufs: number | null }, targetLufs: number): Check[] {
  const v = info.video;
  const a = info.audio;
  const frame = 1 / edl.fps;
  const dur = info.durationS ?? 0;
  return [
    { label: "valid mp4", ok: Boolean(info.formatName?.includes("mp4")) && decode.ok, detail: `${info.formatName}; decode ${decode.ok ? "clean" : decode.error}` },
    { label: "video", ok: v?.codec === "h264" && v.pixFmt === "yuv420p", detail: v ? `${v.codec} ${v.pixFmt}` : "missing" },
    { label: "resolution", ok: v?.width === edl.width && v?.height === edl.height, detail: v ? `${v.width}x${v.height} (want ${edl.width}x${edl.height})` : "—" },
    { label: "frame rate", ok: v?.fps != null && Math.abs(v.fps - edl.fps) < 0.01, detail: `${v?.fps} (want ${edl.fps})` },
    { label: "frames", ok: v?.frames == null || v.frames === edl.totalFrames, detail: `${v?.frames ?? "?"} (want ${edl.totalFrames})` },
    { label: "duration", ok: Math.abs(dur - edl.totalS) <= frame * 1.5, detail: `${dur.toFixed(3)}s (want ${edl.totalS.toFixed(3)}s)` },
    { label: "audio", ok: a?.codec === "aac" && a.sampleRate === 48000, detail: a ? `${a.codec} ${a.sampleRate} Hz ${a.channels} ch` : "missing" },
    { label: "a/v alignment", ok: a?.durationS != null && v?.durationS != null && Math.abs(a.durationS - v.durationS) <= 0.05, detail: `video ${v?.durationS}s, audio ${a?.durationS}s` },
    { label: "loudness", ok: !edl.audio.length || (loud.integratedLufs != null && Math.abs(loud.integratedLufs - targetLufs) <= 2), detail: edl.audio.length ? `${loud.integratedLufs} LUFS (target ${targetLufs})` : "no audio placed (silent bed)" },
  ];
}

/**
 * The font for on-screen text: the project's own, else the system font. A cut with text and no usable
 * font fails the final-render gate instead of silently rendering without the text (D14).
 */
export function textFont(p: Pick<Project, "id" | "edit">, edl: Pick<Edl, "cuts">, fallback: string | null = systemFont()): { fontPath: string | null; checks: GateCheck[] } {
  const own = p.edit.fontFile ? (path.isAbsolute(p.edit.fontFile) ? p.edit.fontFile : projectFile(p.id, p.edit.fontFile)) : null;
  const fontPath = own ?? fallback;
  const withText = edl.cuts.filter((c) => c.text.trim()).map((c) => c.shotId);
  if (!withText.length) return { fontPath, checks: [] };
  const ok = Boolean(fontPath && existsSync(fontPath));
  return { fontPath: ok ? fontPath : null, checks: [ok ? { label: "on-screen text font", ok } : { label: "on-screen text font", ok, reason: `${own ? `the project font ${p.edit.fontFile} is missing` : "no font is set and no system font was found"}; ${[...new Set(withText)].join(", ")} would render without their text` }] };
}

/**
 * A finished encode stays a final only when the project is still the one that was
 * encoded. `final` is false for a preview. A final whose approvals no longer pass
 * is kept as a file and is not the current final.
 */
export function renderStillCurrent(started: Project, fresh: Project, cuts: string[], final: boolean): { ok: boolean; detail: string | null } {
  if (renderInputsHash(fresh) !== renderInputsHash(started)) return { ok: false, detail: "The project changed while this was rendering, so this file is not the current final." };
  if (!final) return { ok: true, detail: null };
  const refused = [...scriptChecks(fresh), ...claimChecks(fresh, cuts)].filter((c) => !c.ok);
  if (refused.length) return { ok: false, detail: `Approvals no longer pass, so this file is not the current final: ${refused.map((c) => c.label).join(", ")}.` };
  return { ok: true, detail: null };
}

export async function renderProject(id: string, opts: { preview?: boolean; dryRun?: boolean } = {}) {
  if (progress.get(id)?.state === "running") throw new StudioError("validation", `A render of ${id} is already running.`);
  const state: RenderProgress = { file: "", outS: 0, totalS: 0, startedAt: new Date().toISOString(), state: "running" };
  progress.set(id, state);
  try {
  const p = await readProject(id);
  const edl = await buildEdl(p);
  if (!edl.cuts.length) throw new StudioError("validation", `Project ${id} has nothing to render.`);
  const font = textFont(p, edl);
  // D15: the owner's script approval and the claims the edit states gate the final render too.
  const story = [...scriptChecks(p), ...claimChecks(p, edl.cuts.map((c) => c.shotId)), ...shortsStoryChecks(p, await refreshShortsBrief(id))];
  const gate = enforceGate(`Render of ${id}`, [...edl.checks, ...font.checks, ...story], { experimental: opts.preview });
  const version = p.renders.length + 1;
  const file = `renders/render_v${version}${gate.experimental ? "_preview" : ""}.mp4`;
  const edlFile = file.replace(/\.mp4$/, ".edl.json");
  const fontPath = font.fontPath;
  const out = projectFile(id, file);
  const tmp = out.replace(/\.mp4$/, ".partial.mp4");
  const captions = p.edit.captionsFile ? projectFile(id, p.edit.captionsFile) : null;
  const fontsDir = existsSync("C:/Windows/Fonts") ? "C:/Windows/Fonts" : null;
  const args = buildFfmpegArgs(edl, p.edit, fontPath, tmp, captions && existsSync(captions) ? captions : null, fontsDir);
  const bin = opts.dryRun ? (() => { try { return resolveFfmpeg().path; } catch { return "ffmpeg (not found)"; } })() : resolveFfmpeg().path;
  if (opts.dryRun) return { dryRun: true as const, file, unapproved: gate.unapproved, edl, ffmpeg: [bin, ...args] };
  try {
    await access(out);
    throw new StudioError("validation", `${file} already exists; renders are never overwritten.`);
  } catch (e) {
    if (e instanceof StudioError) throw e;
  }
  const pre = await preflight(edl);
  const badPre = pre.filter((c) => !c.ok);
  if (badPre.length) throw new StudioError("validation", `Input check failed: ${badPre.map((c) => `${c.label}: ${c.detail}`).join("; ")}`);
  await writeJsonAtomic(projectFile(id, edlFile), { edl, preflight: pre, unapproved: gate.unapproved, ffmpeg: [bin, ...args] });
  Object.assign(state, { file, totalS: edl.totalS });
  try {
    const r = await runProcess(bin, ["-progress", "pipe:1", "-nostats", ...args], TIMEOUT_MS, (chunk) => {
      const t = parseProgress(chunk);
      if (t != null) state.outS = Math.min(t, edl.totalS);
    });
    if (r.code !== 0) throw new StudioError("unknown", `ffmpeg exited ${r.code}: ${r.stderr.trim().slice(-800)}`);
    await rename(tmp, out);
    const [info, decode, loudness] = [await probeMedia(out), await decodeCheck(out), await measureLoudness(out)];
    const checks = validateOutput(edl, info, decode, loudness, p.edit.encode.loudnessI);
    const fresh = await readProject(id);
    const current = renderStillCurrent(p, fresh, edl.cuts.map((c) => c.shotId), !gate.experimental);
    if (!current.ok) checks.push({ label: "inputs unchanged", ok: false, detail: current.detail! });
    const at = new Date().toISOString();
    const record = { version, file, sha256: await sha256File(out), at, preview: gate.experimental || !current.ok, edlFile, inputs: renderInputsHash(p), validation: { ok: checks.every((c) => c.ok), checks, probe: info, loudness } };
    const project = await writeProject({ ...fresh, renders: [...fresh.renders, record], history: [...fresh.history, { at, event: "rendered", detail: `${file}${record.preview ? " (preview)" : ""}; validation ${record.validation.ok ? "passed" : "failed"}` }], updatedAt: at });
    Object.assign(state, { state: "done", outS: edl.totalS });
    return { dryRun: false as const, render: record, unapproved: gate.unapproved, project };
  } catch (e) {
    Object.assign(state, { state: "failed", error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
  } finally {
    if (progress.get(id)?.state === "running") progress.delete(id);
  }
}
