/**
 * Local FFmpeg/FFprobe tooling for the editor: binary resolution, a bounded
 * process runner, ffprobe stream info and a decode check. Patterns follow
 * MarketMonth's render/media-preflight (env → PATH, ffprobe JSON, decode to
 * null) without depending on it.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";

const exe = (base: string) => (process.platform === "win32" ? `${base}.exe` : base);

/** Find an executable on PATH without spawning. */
export function findOnPath(base: string, pathEnv = process.env.PATH ?? process.env.Path ?? ""): string | null {
  const sep = process.platform === "win32" ? ";" : ":";
  for (const dir of pathEnv.split(sep).filter(Boolean)) {
    const candidate = path.join(dir, exe(base));
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveTool(envName: string, base: string, sibling?: string | null): { path: string; source: string } {
  const fromEnv = process.env[envName]?.trim();
  const tried: string[] = [];
  if (fromEnv) {
    if (existsSync(fromEnv)) return { path: fromEnv, source: "env" };
    tried.push(`${envName}=${fromEnv} (missing)`);
  }
  if (sibling) {
    const s = path.join(path.dirname(sibling), exe(base));
    if (existsSync(s)) return { path: s, source: "sibling" };
  }
  const onPath = findOnPath(base);
  if (onPath) return { path: onPath, source: "path" };
  tried.push(`${base} on PATH (not found)`);
  throw new StudioError("validation", `${base} not found. Tried: ${tried.join("; ")}. Set ${envName} in .env.local to the full path of ${exe(base)}.`);
}

/** FFmpeg: STUDIO_FFMPEG, else PATH. */
export const resolveFfmpeg = () => resolveTool("STUDIO_FFMPEG", "ffmpeg");

/** A bold system font for on-screen text and cards when the project sets none (STUDIO_CARD_FONT overrides); null when none is installed. */
export function systemFont(): string | null {
  const c = [process.env.STUDIO_CARD_FONT, "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"].filter((x): x is string => Boolean(x));
  return c.find((f) => existsSync(f)) ?? null;
}
/** FFprobe: STUDIO_FFPROBE, else next to ffmpeg, else PATH. */
export function resolveFfprobe() {
  let ff: string | null = null;
  try {
    ff = resolveFfmpeg().path;
  } catch {
    /* fall through to PATH */
  }
  return resolveTool("STUDIO_FFPROBE", "ffprobe", ff);
}

export type ProcessResult = { code: number | null; stdout: string; stderr: string };

/** Run a process with a timeout; stdout lines go to onStdout as they arrive. */
export function runProcess(bin: string, args: string[], timeoutMs: number, onStdout?: (chunk: string) => void): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new StudioError("timeout", `${path.basename(bin)} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);
    child.stdout.on("data", (c: Buffer) => {
      const s = c.toString("utf8");
      stdout += s;
      onStdout?.(s);
    });
    child.stderr.on("data", (c: Buffer) => {
      stderr = (stderr + c.toString("utf8")).slice(-20_000);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new StudioError("unknown", `Could not start ${bin}: ${e.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

export type MediaInfo = {
  durationS: number | null;
  formatName: string | null;
  video: { codec: string; width: number; height: number; fps: number | null; frames: number | null; durationS: number | null; pixFmt: string | null } | null;
  audio: { codec: string; sampleRate: number; channels: number; durationS: number | null } | null;
};

const n = (v: unknown) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
function rate(r: unknown): number | null {
  if (typeof r !== "string") return null;
  const [a, b] = r.split("/").map(Number);
  return a && b ? Math.round((a / b) * 1000) / 1000 : null;
}

/** Parse `ffprobe -print_format json -show_format -show_streams`. */
export function parseProbe(raw: string): MediaInfo {
  const d = JSON.parse(raw) as { format?: Record<string, unknown>; streams?: Record<string, unknown>[] };
  const v = d.streams?.find((s) => s.codec_type === "video" && !(s.disposition as Record<string, number> | undefined)?.attached_pic);
  const a = d.streams?.find((s) => s.codec_type === "audio");
  return {
    durationS: n(d.format?.duration),
    formatName: (d.format?.format_name as string) ?? null,
    video: v ? { codec: String(v.codec_name), width: Number(v.width), height: Number(v.height), fps: rate(v.avg_frame_rate) ?? rate(v.r_frame_rate), frames: n(v.nb_frames), durationS: n(v.duration), pixFmt: (v.pix_fmt as string) ?? null } : null,
    audio: a ? { codec: String(a.codec_name), sampleRate: Number(a.sample_rate), channels: Number(a.channels), durationS: n(a.duration) } : null,
  };
}

export async function probeMedia(file: string): Promise<MediaInfo> {
  const r = await runProcess(resolveFfprobe().path, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], 30_000);
  if (r.code !== 0) throw new StudioError("validation", `ffprobe could not read ${path.basename(file)}: ${r.stderr.trim().slice(0, 300)}`);
  return parseProbe(r.stdout);
}

/** Full decode to null; any stderr output at -v error is a failure. */
export async function decodeCheck(file: string): Promise<{ ok: boolean; error: string | null }> {
  const r = await runProcess(resolveFfmpeg().path, ["-v", "error", "-i", file, "-f", "null", "-"], 5 * 60_000);
  const err = r.stderr.trim();
  return r.code === 0 && !err ? { ok: true, error: null } : { ok: false, error: err.slice(0, 300) || `exit ${r.code}` };
}

/** Integrated loudness (LUFS) and true peak via loudnorm's measurement pass. */
export async function measureLoudness(file: string): Promise<{ integratedLufs: number | null; truePeakDb: number | null }> {
  const r = await runProcess(resolveFfmpeg().path, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"], 5 * 60_000);
  const m = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!m) return { integratedLufs: null, truePeakDb: null };
  const j = JSON.parse(m[0]) as { input_i: string; input_tp: string };
  return { integratedLufs: n(j.input_i), truePeakDb: n(j.input_tp) };
}

/** Parse ffmpeg `-progress pipe:1` key=value blocks into the latest out_time in seconds. */
export function parseProgress(chunk: string): number | null {
  const all = [...chunk.matchAll(/out_time_(?:us|ms)=(\d+)/g)];
  const last = all[all.length - 1];
  return last ? Number(last[1]) / 1e6 : null;
}
