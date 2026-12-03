/**
 * Graphic shots get a clean text card automatically: the shot's on-screen
 * text, centred, on the brand's colors (or the studio's ink and brass when
 * the brand has none), rendered by the existing FFmpeg. Saved as a versioned
 * project file and approved by the studio's own check (text and size are
 * deterministic). Replace image still works for a designed card.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { readBrandProfile } from "@/lib/brands/store";
import { escapeFilterPath, escapeFilterText } from "@/lib/editor/ffmpeg";
import { resolveFfmpeg, runProcess } from "@/lib/editor/media";
import { sha256 } from "@/lib/media/hash";
import { decide } from "@/lib/quality/approval";
import { cardKind, cardProps, remotionCli, remotionColors, renderCard, type CardKind } from "@/lib/remotion/render";
import { IMAGE_PIN, SHOT_TAKE_PIN } from "./refs";
import type { Project, Shot } from "./schema";
import { orderedShots } from "./shots";
import { projectFile, readProject, writeProject } from "./store";

const NAMED: Record<string, string> = { black: "0x111111", white: "0xffffff", navy: "0x14213d", teal: "0x0f766e", green: "0x166534", blue: "0x1d4ed8", orange: "0xf97316", gold: "0xd9a441", yellow: "0xfacc15", red: "0xdc2626", purple: "0x6d28d9", gray: "0x4b5563", grey: "0x4b5563" };

/** Background and accent from free-text brand colors ("#0F766E and white", "navy, gold"). */
export function cardColors(colors: string): { bg: string; accent: string } {
  const hex = [...colors.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => `0x${m[1]!.toLowerCase()}`);
  const found = hex.length ? hex : [...colors.matchAll(/\b([a-z]+)\b/gi)].map((m) => NAMED[m[1]!.toLowerCase()]).filter((x): x is string => Boolean(x));
  const dark = found.filter((c) => c !== "0xffffff");
  return { bg: dark[0] ?? "0x15120f", accent: dark[1] ?? (dark[0] && dark[0] !== "0xd9a441" ? "0xd9a441" : "0xffffff") };
}

/** Break text into centred lines of about `max` characters. */
export function wrapCard(text: string, max = 16): string[] {
  const out: string[] = [];
  for (const w of text.replace(/\s+/g, " ").trim().split(" ")) {
    const last = out.at(-1);
    if (last !== undefined && (last + " " + w).length <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out.slice(0, 8);
}

export function cardText(s: Pick<Shot, "onScreenText" | "beat">): string {
  return (s.onScreenText || s.beat || "").replace(/["“”]/g, "").trim().slice(0, 90);
}

function fontFile(): string | null {
  const c = [process.env.STUDIO_CARD_FONT, "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"].filter((x): x is string => Boolean(x));
  return c.find((f) => existsSync(f)) ?? null;
}

/** FFmpeg args for one card PNG (pure, for tests). With `logo`, the brand logo sits on a light panel above the text (closing card). */
export function cardArgs(lines: string[], colors: { bg: string; accent: string }, w: number, h: number, font: string, out: string, logo: string | null = null): string[] {
  // more than six lines shrink the type instead of dropping words
  const size = Math.round(w * 0.085 * Math.min(1, 6 / Math.max(1, lines.length)));
  const lh = Math.round(size * 1.25);
  const lw = Math.round(w * 0.56);
  const pad = Math.round(w * 0.05);
  const py = Math.round(h * 0.2);
  const panelH = Math.round(lw * 0.42) + 2 * pad;
  const centred = Math.round((logo ? h * 0.56 : h / 2) - (lines.length * lh) / 2);
  // with a logo the text always starts below its panel (long closing cards used to run up into it)
  const top = logo ? Math.max(centred, py + panelH + Math.round(lh * 0.5)) : centred;
  const draw = lines.map((l, i) => `drawtext=fontfile='${escapeFilterPath(font)}':text='${escapeFilterText(l)}':fontcolor=white:fontsize=${size}:x=(w-text_w)/2:y=${top + i * lh}`);
  const bar = `drawbox=x=${Math.round(w * 0.38)}:y=${top + lines.length * lh + Math.round(lh * 0.5)}:w=${Math.round(w * 0.24)}:h=${Math.max(6, Math.round(h * 0.006))}:color=${colors.accent}:t=fill`;
  if (!logo) return ["-y", "-f", "lavfi", "-i", `color=c=${colors.bg}:s=${w}x${h}`, "-frames:v", "1", "-vf", [...draw, bar].join(","), out];
  const panel = `drawbox=x=${Math.round((w - lw) / 2) - pad}:y=${py}:w=${lw + 2 * pad}:h=${panelH}:color=0xfffcf7:t=fill`;
  const graph = `[0]${[panel, ...draw, bar].join(",")}[bg];[1]scale=${lw}:-1[lg];[bg][lg]overlay=x=(W-w)/2:y=${py + pad}+(${Math.round(lw * 0.42)}-h)/2,format=rgb24`;
  return ["-y", "-f", "lavfi", "-i", `color=c=${colors.bg}:s=${w}x${h}`, "-i", logo, "-frames:v", "1", "-filter_complex", graph, out];
}

/** The brand logo file, when the profile names one that exists (relative paths are from the app folder). */
export function brandLogo(logoPath: string | undefined | null, root = process.cwd()): string | null {
  if (!logoPath?.trim()) return null;
  const f = path.isAbsolute(logoPath) ? logoPath : path.join(root, logoPath);
  return existsSync(f) ? f : null;
}

/** Shots that show a phone screen: image models draw blank or fake screens, so the edit shows a designed price-comparison screen instead. */
export const PHONE_UI = "[phone-ui]";
export const isPhoneShot = (s: Pick<Shot, "technique" | "imagePrompt" | "beat">) => s.technique !== "talking" && /\b(smart)?phone\b|\bscreen\b/i.test(`${s.imagePrompt} ${s.beat}`);

/**
 * A phone showing a brand-styled price comparison: three generic retailer rows
 * with "$—" placeholders (never made-up prices), the best row highlighted in
 * the brand accent, the shot's on-screen text as the title, the logo on top.
 */
export function phoneUiArgs(title: string, colors: { bg: string; accent: string }, w: number, h: number, font: string, out: string, logo: string | null): string[] {
  const pw = Math.round(w * 0.62), ph = Math.round(pw * 2.05), px = Math.round((w - pw) / 2), py = Math.round((h - ph) / 2);
  const b = Math.round(pw * 0.035);
  const sx = px + b, sy = py + b * 2, sw = pw - 2 * b, sh = ph - 4 * b;
  const fs = Math.round(sw * 0.07), small = Math.round(sw * 0.055);
  const t = (txt: string, x: string, y: number, size: number, color: string) => `drawtext=fontfile='${escapeFilterPath(font)}':expansion=none:text='${escapeFilterText(txt)}':fontcolor=${color}:fontsize=${size}:x=${x}:y=${y}`;
  const rows = ["Retailer A", "Retailer B", "Retailer C"];
  const rowY = (i: number) => sy + Math.round(sh * 0.36) + i * Math.round(sh * 0.15);
  const f = [
    `drawbox=x=${px}:y=${py}:w=${pw}:h=${ph}:color=0x0b0f17:t=fill`,
    `drawbox=x=${sx}:y=${sy}:w=${sw}:h=${sh}:color=0xfffcf7:t=fill`,
    ...wrapCard(title || "Compare prices", 18).slice(0, 2).map((l, i) => t(l, `${sx}+(${sw}-text_w)/2`, sy + Math.round(sh * 0.17) + i * Math.round(fs * 1.25), fs, "0x121e31")),
    ...rows.flatMap((r, i) => [
      `drawbox=x=${sx + Math.round(sw * 0.06)}:y=${rowY(i)}:w=${Math.round(sw * 0.88)}:h=${Math.round(sh * 0.12)}:color=${i === 1 ? colors.accent + "@0.18" : "0xf0ede6"}:t=fill`,
      t(r, `${sx + Math.round(sw * 0.11)}`, rowY(i) + Math.round(sh * 0.035), small, "0x121e31"),
      t("$—", `${sx + Math.round(sw * 0.94)}-text_w-${Math.round(sw * 0.05)}`, rowY(i) + Math.round(sh * 0.035), small, "0x121e31"),
      ...(i === 1 ? [t("Best price", `${sx + Math.round(sw * 0.11)}`, rowY(i) + Math.round(sh * 0.075), Math.round(small * 0.8), colors.accent)] : []),
    ]),
  ];
  if (!logo) return ["-y", "-f", "lavfi", "-i", `color=c=${colors.bg}:s=${w}x${h}`, "-frames:v", "1", "-vf", f.join(","), out];
  const lw = Math.round(sw * 0.42);
  return ["-y", "-f", "lavfi", "-i", `color=c=${colors.bg}:s=${w}x${h}`, "-i", logo, "-frames:v", "1", "-filter_complex", `[0]${f.join(",")}[bg];[1]scale=${lw}:-1[lg];[bg][lg]overlay=x=(W-w)/2:y=${sy + Math.round(sh * 0.04)},format=rgb24`, out];
}

/** Phone shots become designed phone-screen graphics (made by makeTextCards). */
export function phoneShotsToUi(p: Project): { project: Project; changed: string[] } {
  const changed: string[] = [];
  const shots = p.shots.map((s) => {
    if (!isPhoneShot(s) || s.notes.includes(PHONE_UI) || (s.startImage && s.imageApproval.status === "approved")) return s;
    changed.push(s.id);
    return { ...s, technique: "graphic" as const, startImage: null, notes: `${s.notes} ${PHONE_UI}`.trim() };
  });
  return changed.length ? { project: { ...p, shots }, changed } : { project: p, changed };
}

export type CardDeps = {
  render: (args: string[]) => Promise<void>;
  /** Animated card (MP4 + poster PNG) for shots whose notes ask for "remotion:<kind>"; absent = still card. */
  animate?: (kind: CardKind, props: Record<string, unknown>, outMp4: string, outPng: string, size: { width: number; height: number; fps: number; durationS: number }) => Promise<void>;
};
const DEFAULT_DEPS: CardDeps = {
  animate: remotionCli() ? (kind, props, mp4, png, size) => renderCard(kind, props, mp4, png, size) : undefined,
  render: async (args) => {
    const r = await runProcess(resolveFfmpeg().path, args, 60_000);
    if (r.code !== 0) throw new Error(`ffmpeg card failed: ${r.stderr.slice(-300)}`);
  },
};

/** Make cards for every graphic shot without an image. Returns the shot ids done. */
export async function makeTextCards(projectId: string, deps: CardDeps = DEFAULT_DEPS): Promise<{ made: string[]; skipped: string[] }> {
  let p: Project = await readProject(projectId);
  const font = fontFile();
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const colors = cardColors(brand?.colors ?? "");
  const logo = brandLogo(brand?.logoPath);
  const order = orderedShots(p);
  const closingId = order.at(-1)?.technique === "graphic" ? order.at(-1)!.id : null;
  const made: string[] = [];
  const skipped: string[] = [];
  for (const s of orderedShots(p)) {
    if (s.technique !== "graphic" || s.startImage) continue;
    const text = cardText(s);
    if (!text || !font) { skipped.push(`${s.id} (${text ? "no font found" : "no on-screen text"})`); continue; }
    const v = s.candidates.length + 1;
    const rel = `cards/${s.id}-v${v}.png`;
    const out = projectFile(p.id, rel);
    await mkdir(path.dirname(out), { recursive: true });
    const phone = s.notes.includes(PHONE_UI);
    const withLogo = s.id === closingId || phone ? logo : null;
    const kind = cardKind(s.notes);
    if (kind && deps.animate) {
      const relMp4 = `cards/${s.id}-v${v}.mp4`;
      const size = { width: p.format.width, height: p.format.height, fps: p.format.fps, durationS: Math.max(s.durationS, p.format.maxCutS) };
      const done = await deps.animate(kind, cardProps(kind, s.onScreenText || text, remotionColors(brand?.colors ?? ""), logo), projectFile(p.id, relMp4), out, size).then(() => true, (e: Error) => { skipped.push(`${s.id} (animated card failed, still card used: ${e.message.slice(0, 120)})`); return false; });
      if (done) {
        const at = new Date().toISOString();
        const posterHash = sha256(await readFile(out));
        const videoHash = sha256(await readFile(projectFile(p.id, relMp4)));
        const poster = { kind: "file" as const, id: null, file: rel, sha256: posterHash, version: v, note: `animated ${kind} card poster` };
        const take = { kind: "file" as const, id: null, file: relMp4, sha256: videoHash, version: v, note: `animated ${kind} card`, takeId: `take${s.takes.length + 1}`, recipeId: "remotion-card", recipeFingerprint: null, promptId: null, seed: null, experimental: false, source: null, sourceHash: null, at };
        const ok = { decision: "approve" as const, by: "Studio auto-check", notes: `Animated ${kind} card: the shot's on-screen text on brand colors, rendered by Remotion at the project size.` };
        const next: Shot = { ...s, startImage: poster, takes: [...s.takes, take], selectedTakeId: take.takeId, imageApproval: decide({ ...ok, pins: { [IMAGE_PIN]: posterHash }, at }), approval: decide({ ...ok, pins: { [SHOT_TAKE_PIN]: videoHash }, at }) };
        p = { ...p, shots: p.shots.map((x) => (x.id === s.id ? next : x)), history: [...p.history, { at, event: "text_card", detail: `${s.id} ${relMp4} (remotion ${kind})` }], updatedAt: at };
        made.push(s.id);
        continue;
      }
    }
    await deps.render(phone ? phoneUiArgs(text, colors, p.format.width, p.format.height, font, out, logo) : cardArgs(wrapCard(text), colors, p.format.width, p.format.height, font, out, withLogo));
    const hash = sha256(await readFile(out));
    const at = new Date().toISOString();
    const ref = { kind: "file" as const, id: null, file: rel, sha256: hash, version: v, note: "text card" };
    const ok = { decision: "approve" as const, by: "Studio auto-check", notes: `Text card: the shot's on-screen text on brand colors${withLogo ? " with the brand logo" : ""}, rendered at the project size.` };
    const next: Shot = { ...s, startImage: ref, candidates: [...s.candidates, { ...ref, takeId: `cand${v}`, recipeId: "text-card", recipeFingerprint: null, promptId: null, seed: null, experimental: false, source: null, sourceHash: null, at }], imageApproval: decide({ ...ok, pins: { [IMAGE_PIN]: hash }, at }), approval: decide({ ...ok, pins: { [SHOT_TAKE_PIN]: hash }, at }) };
    p = { ...p, shots: p.shots.map((x) => (x.id === s.id ? next : x)), history: [...p.history, { at, event: "text_card", detail: `${s.id} ${rel}` }], updatedAt: at };
    made.push(s.id);
  }
  if (made.length) await writeProject(p);
  return { made, skipped };
}
