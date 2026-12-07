/**
 * Real burned-in captions: word-timed from each talking shot's voice take
 * (faster-whisper word timestamps), spelled from the script, 2-4 words per
 * caption, big bold font in the lower-middle third (clear of the face), with
 * the word being spoken in the brand's accent color. Written as an ASS file the
 * render burns in with FFmpeg's libass.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { readBrandProfile } from "@/lib/brands/store";
import { transcribeWords, type HeardWord } from "@/lib/voices/asr";
import { voiceDir } from "@/lib/voices/store";
import { cardColors } from "./cards";
import { voicePlacements } from "./shots";
import type { Project } from "./schema";
import { projectFile, readProject, writeProject } from "./store";

export type CapWord = { w: string; s: number; e: number };

const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

/** Script words carry the spelling; heard words carry the timing (matched in order, proportionally when counts differ). */
export function timeScriptWords(script: string, heard: HeardWord[]): CapWord[] {
  const sw = script.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!sw.length || !heard.length) return [];
  if (sw.length === heard.length) return sw.map((w, i) => ({ w, s: heard[i]!.s, e: heard[i]!.e }));
  let j = 0;
  return sw.map((w, i) => {
    const look = heard.slice(j, j + 3).findIndex((h) => clean(h.w) === clean(w));
    if (look >= 0) j += look;
    else j = Math.min(heard.length - 1, Math.max(j, Math.round((i * heard.length) / sw.length)));
    const h = heard[Math.min(j, heard.length - 1)]!;
    j = Math.min(heard.length - 1, j + 1);
    return { w, s: h.s, e: h.e };
  });
}

/** 2-4 words per caption; break after punctuation or a pause. */
export function groupWords(words: CapWord[], max = 4): CapWord[][] {
  const out: CapWord[][] = [];
  let cur: CapWord[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const punct = /[.,;:!?]$/.test(w.w);
    const pause = next ? next.s - w.e > 0.3 : true;
    if (cur.length >= max || ((punct || pause) && cur.length >= 2) || !next) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  // a lone trailing word joins the previous caption
  for (let i = out.length - 1; i > 0; i--) if (out[i]!.length === 1 && out[i - 1]!.length < max) { out[i - 1]!.push(...out[i]!); out.splice(i, 1); }
  return out;
}

const assTime = (t: number) => {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};
/** 0xRRGGBB -> ASS &HBBGGRR& */
export const assColor = (hex: string) => { const h = hex.replace(/^0x|^#/, "").padStart(6, "0"); return `&H${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}&`.toUpperCase(); };
const esc = (w: string) => w.replace(/[{}\\]/g, "");

/** The ASS document: one event per spoken word, the caption group shown with that word highlighted. */
export function buildAss(groups: CapWord[][], w: number, h: number, accent: string, font = "Arial Black"): string {
  const size = Math.round(w * 0.078);
  const head = [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${w}`, `PlayResY: ${h}`, "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,${font},${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,${Math.round(size * 0.09)},${Math.round(size * 0.04)},2,${Math.round(w * 0.08)},${Math.round(w * 0.08)},${Math.round(h * 0.22)},1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const ev: string[] = [];
  groups.forEach((g, gi) => {
    const nextStart = groups[gi + 1]?.[0]?.s ?? Infinity;
    g.forEach((word, k) => {
      const start = word.s;
      const end = k < g.length - 1 ? g[k + 1]!.s : Math.min(nextStart, Math.max(word.e, word.s + 0.25) + 0.12);
      const text = g.map((x, i) => (i === k ? `{\\c${assColor(accent)}}${esc(x.w)}{\\c&HFFFFFF&}` : esc(x.w))).join(" ");
      if (end > start) ev.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Cap,,0,0,0,,${text}`);
    });
  });
  return [...head, ...ev, ""].join("\n");
}

/** Where each shot's voice take begins on the timeline (second 0 of the take), from the same placements the render uses. */
export function voiceStarts(p: Project): Map<string, number> {
  return new Map(voicePlacements(p).filter((v) => v.shotId && v.ref.kind === "voiceTake").map((v) => [v.shotId!, v.startS - v.inS]));
}

/** Pauses in each talking take (midpoints of word gaps of 0.15 s or more, seconds into the take). */
export async function speechPauses(p: Project, deps: CaptionDeps = { words: transcribeWords }, hint = ""): Promise<Record<string, number[]>> {
  return (await speechTiming(p, deps, hint)).pauses;
}

/** Word gaps (pauses) and first-to-last word span, in seconds into each talking shot's voice take. */
export async function speechTiming(p: Project, deps: CaptionDeps = { words: transcribeWords }, hint = ""): Promise<{ pauses: Record<string, number[]>; spans: Record<string, [number, number]> }> {
  const pauses: Record<string, number[]> = {};
  const spans: Record<string, [number, number]> = {};
  for (const s of p.shots) {
    if (s.technique !== "talking" || !s.audio?.id || !s.audio.file) continue;
    const w = (await deps.words(path.join(voiceDir(s.audio.id), s.audio.file), hint).catch(() => ({ words: [] as HeardWord[] }))).words;
    pauses[s.id] = w.slice(1).map((x, i) => ({ gap: x.s - w[i]!.e, mid: (x.s + w[i]!.e) / 2 })).filter((g) => g.gap >= 0.15).map((g) => Math.round(g.mid * 100) / 100);
    if (w.length) spans[s.id] = [w[0]!.s, w.at(-1)!.e];
  }
  return { pauses, spans };
}

export type CaptionDeps = { words: (file: string, hint: string) => Promise<{ words: HeardWord[] }> };

/** Build captions for the current edit and point the render at them. */
export async function makeCaptions(projectId: string, deps: CaptionDeps = { words: transcribeWords }): Promise<{ file: string; groups: number } | null> {
  const p = await readProject(projectId);
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const accent = cardColors(brand?.colors ?? "").accent;
  const lines = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const starts = voiceStarts(p);
  const all: CapWord[][] = [];
  for (const [shotId, t0] of starts) {
    const s = p.shots.find((x) => x.id === shotId)!;
    const text = s.lineIds.map((id) => lines.get(id) ?? "").join(" ").trim();
    if (!text || !s.audio?.id || !s.audio.file) continue;
    const heard = await deps.words(path.join(voiceDir(s.audio.id), s.audio.file), brand?.name ?? "");
    const words = timeScriptWords(text, heard.words).map((w) => ({ ...w, s: w.s + t0, e: w.e + t0 })).filter((w) => w.e > 0);
    all.push(...groupWords(words));
  }
  if (!all.length) return null;
  all.sort((a, b) => a[0]!.s - b[0]!.s);
  const rel = `captions/captions_v${p.renders.length + 1}.ass`;
  const out = projectFile(p.id, rel);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, buildAss(all, p.format.width, p.format.height, accent), "utf8");
  const cur = await readProject(projectId);
  await writeProject({ ...cur, edit: { ...cur.edit, captionsFile: rel } });
  return { file: rel, groups: all.length };
}
