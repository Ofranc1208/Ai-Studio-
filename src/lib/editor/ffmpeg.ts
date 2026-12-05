/**
 * One ffmpeg invocation for the whole edit: every cut is trimmed, framed,
 * optionally pushed in and titled, then concatenated; the voice bed is mixed
 * and loudness-normalised; video and audio are encoded once. Pure module.
 */
import type { Project } from "@/lib/projects/schema";
import type { Edl } from "./edl";

/** Text for a single-quoted drawtext value: escaped for the option parser, quotes made typographic (expansion is off). */
export function escapeFilterText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/,/g, "\\,").replace(/%/g, "\\%").replace(/'/g, "\u2019");
}

/** Windows paths in filter options: forward slashes, escaped drive colon. */
export function escapeFilterPath(p: string): string {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

const num = (n: number) => String(Math.round(n * 10000) / 10000);

export function buildFfmpegArgs(edl: Edl, edit: Project["edit"], fontPath: string | null, outFile: string, captionsPath: string | null = null, fontsDir: string | null = null): string[] {
  const { fps, width: W, height: H } = edl;
  const args: string[] = ["-hide_banner", "-v", "error", "-y"];
  const graph: string[] = [];
  for (const c of edl.cuts) {
    const d = c.frames / fps;
    if (c.isImage) args.push("-loop", "1", "-framerate", num(fps), "-t", num(d + 1), "-i", c.path);
    else args.push("-ss", num(c.inS), "-t", num(d + 1), "-i", c.path);
    const f = [`[${c.index}:v]fps=${num(fps)}`, `scale=${W}:${H}:force_original_aspect_ratio=increase`, `crop=${W}:${H}`, "setsar=1", `tpad=stop_mode=clone:stop_duration=${num(d)}`, `trim=end_frame=${c.frames}`, "setpts=PTS-STARTPTS"];
    const [z0, z1] = c.zoom;
    const pan = c.focusTo && (c.focusTo[0] !== c.focus[0] || c.focusTo[1] !== c.focus[1]) ? c.focusTo : null;
    if (z0 !== 1 || z1 !== 1 || pan) {
      const n = Math.max(1, c.frames - 1);
      const [fx, fy] = c.focus;
      const [tx, ty] = pan ?? c.focus;
      const at = (a: number, b: number) => (a === b ? num(a) : `(${num(a)}+(${num(b - a)})*on/${n})`);
      f.push(`scale=${W * 2}:${H * 2}:flags=lanczos`);
      f.push(`zoompan=z='${num(z0)}+(${num(z1 - z0)})*on/${n}':x='max(0\\,min(iw-iw/zoom\\,${at(fx, tx)}*iw-iw/zoom/2))':y='max(0\\,min(ih-ih/zoom\\,${at(fy, ty)}*ih-ih/zoom/2))':d=1:s=${W}x${H}:fps=${num(fps)}`);
    }
    if (edit.videoFilter && c.technique !== "graphic") f.push(edit.videoFilter);
    if (c.text && fontPath) {
      const s = edit.textStyle;
      // Fit the longest line, not the whole string: a two-line caption must not shrink as if it were one line.
      const longest = Math.max(1, ...c.text.split("\n").map((l) => l.length));
      const size = Math.round(Math.min(W * s.sizeFrac, (W * 1.45) / longest));
      f.push(`drawtext=fontfile='${escapeFilterPath(fontPath)}':expansion=none:text='${escapeFilterText(c.text)}':fontsize=${size}:fontcolor=${s.color}:x=(w-text_w)/2:y=${Math.round(H * s.yFrac)}:box=1:boxcolor=${s.box}:boxborderw=${Math.round(W * 0.024)}`);
    }
    graph.push(`${f.join(",")}[v${c.index}]`);
  }
  const caps = captionsPath ? `,ass='${escapeFilterPath(captionsPath)}'${fontsDir ? `:fontsdir='${escapeFilterPath(fontsDir)}'` : ""}` : "";
  graph.push(`${edl.cuts.map((c) => `[v${c.index}]`).join("")}concat=n=${edl.cuts.length}:v=1:a=0${caps}[vout]`);

  const T = num(edl.totalS);
  const base = edl.cuts.length;
  if (edl.audio.length) {
    edl.audio.forEach((a, j) => {
      args.push("-i", a.path);
      const ms = Math.round(a.startS * 1000);
      const span = a.durationS ? `:end=${num(a.inS + a.durationS)}` : "";
      const fades = a.durationS ? `,afade=t=in:d=0.08,afade=t=out:st=${num(Math.max(0, a.durationS - 0.12))}:d=0.12` : "";
      graph.push(`[${base + j}:a]atrim=start=${num(a.inS)}${span},asetpts=PTS-STARTPTS${fades},aresample=48000,aformat=channel_layouts=stereo,volume=${num(a.gainDb)}dB,adelay=${ms}:all=1[a${j}]`);
    });
    graph.push(`${edl.audio.map((_, j) => `[a${j}]`).join("")}amix=inputs=${edl.audio.length}:normalize=0:duration=longest,apad=whole_dur=${T},atrim=end=${T},loudnorm=I=${num(edit.encode.loudnessI)}:TP=-1.5:LRA=11,aresample=48000[aout]`);
  } else {
    args.push("-f", "lavfi", "-t", T, "-i", "anullsrc=r=48000:cl=stereo");
    graph.push(`[${base}:a]anull[aout]`);
  }
  args.push("-filter_complex", graph.join(";"), "-map", "[vout]", "-map", "[aout]");
  args.push("-c:v", "libx264", "-preset", edit.encode.preset, "-crf", String(edit.encode.crf), "-pix_fmt", "yuv420p", "-r", num(fps), "-frames:v", String(edl.totalFrames));
  args.push("-c:a", "aac", "-b:a", edit.encode.audioBitrate, "-t", T, "-movflags", "+faststart", outFile);
  return args;
}
