/**
 * Remotion renders the words on screen (cards, price cards, end cards, label
 * text on blank bottles). It lives in its own subproject (`remotion/`, own
 * package.json) and is driven through its CLI, so the app build never bundles
 * it. Models never write text; this does.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type RemotionColors = { bg: string; accent: string; highlight: string; paper: string };
export const STUDIO_COLORS: RemotionColors = { bg: "#121e31", accent: "#65ad16", highlight: "#ff8700", paper: "#fffcf7" };
export type CardKind = "headline" | "price" | "end";
export const COMPOSITION: Record<CardKind, string> = { headline: "Headline", price: "PriceCard", end: "EndCard" };

export const remotionDir = (root = process.cwd()) => path.join(root, "remotion");
export function remotionCli(root = process.cwd()): string | null {
  const f = path.join(remotionDir(root), "node_modules", "@remotion", "cli", "remotion-cli.js");
  return existsSync(f) ? f : null;
}

/** The card kind a shot asks for in its notes ("remotion:price"), or null. */
export function cardKind(notes: string): CardKind | null {
  const m = /\bremotion:(headline|price|end)\b/.exec(notes);
  return m ? (m[1] as CardKind) : null;
}

/** Brand colors from free text: hex codes in order (bg, accent, highlight, paper); missing ones keep the studio palette. */
export function remotionColors(text: string): RemotionColors {
  const hex = [...text.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
  const [bg, accent, highlight, paper] = hex;
  return { bg: bg ?? STUDIO_COLORS.bg, accent: accent ?? STUDIO_COLORS.accent, highlight: highlight ?? STUDIO_COLORS.highlight, paper: paper ?? STUDIO_COLORS.paper };
}

const PRICE_ROW = /\$\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+)/;
/** Props for a card from the shot's on-screen text. Price rows are "$12 / 60 servings"; the cheapest per serving wins. Any other line is the tag. */
export function cardProps(kind: CardKind, text: string, colors: RemotionColors, logo: string | null): Record<string, unknown> {
  const lines = text.split(/\n|\s\|\s/).map((l) => l.trim()).filter(Boolean);
  if (kind === "price") {
    const rows = lines.filter((l) => PRICE_ROW.test(l)).map((l, i) => {
      const m = PRICE_ROW.exec(l)!;
      return { label: `Bottle ${String.fromCharCode(65 + i)}`, price: Number(m[1]), servings: Number(m[2]) };
    });
    const best = rows.reduce((b, r, i) => (r.price / r.servings < rows[b]!.price / rows[b]!.servings ? i : b), 0);
    const tag = lines.find((l) => !PRICE_ROW.test(l)) ?? "EXAMPLE PRICES";
    return { colors, tag, rows: rows.map((r, i) => ({ ...r, winner: rows.length > 1 && i === best })), footnote: /example/i.test(tag) ? "Example numbers, not real prices" : undefined };
  }
  if (kind === "end") return { colors, headline: lines[0] ?? "", sub: lines[1], small: lines[2], logo };
  return { colors, lines };
}

export function remotionArgs(cli: string, mode: "render" | "still", composition: string, out: string, propsFile: string, frame = 0): string[] {
  return [cli, mode, "src/index.ts", composition, out, `--props=${propsFile}`, "--log=error", ...(mode === "still" ? [`--frame=${frame}`] : ["--codec=h264", "--crf=16"])];
}

/** Copy a file into remotion/public/_in and return the name to pass as a prop. */
export async function stageAsset(file: string, root = process.cwd()): Promise<string> {
  const name = `${createHash("sha1").update(path.resolve(file)).digest("hex").slice(0, 10)}-${path.basename(file)}`;
  const dir = path.join(remotionDir(root), "public", "_in");
  await mkdir(dir, { recursive: true });
  await copyFile(file, path.join(dir, name));
  return `_in/${name}`;
}

export type RemotionJob = { composition: string; props: Record<string, unknown>; out: string; still?: boolean; frame?: number; timeoutMs?: number };
export async function renderRemotion(job: RemotionJob, root = process.cwd()): Promise<void> {
  const cli = remotionCli(root);
  if (!cli) throw new Error("Remotion is not installed (run npm install in remotion/).");
  const dir = remotionDir(root);
  await mkdir(path.join(dir, "out"), { recursive: true });
  await mkdir(path.dirname(job.out), { recursive: true });
  const propsFile = path.join(dir, "out", `props-${process.pid}-${Date.now()}.json`);
  await writeFile(propsFile, JSON.stringify(job.props), "utf8");
  await new Promise<void>((resolve, reject) => {
    execFile(process.execPath, remotionArgs(cli, job.still ? "still" : "render", job.composition, path.resolve(job.out), propsFile, job.frame ?? 0), { cwd: dir, timeout: job.timeoutMs ?? 240_000, maxBuffer: 8 << 20, windowsHide: true }, (err, _o, stderr) =>
      err ? reject(new Error(`Remotion ${job.composition} failed: ${String(stderr || err.message).slice(-400)}`)) : resolve(),
    );
  });
}

/** Animated card: an MP4 and its poster PNG (last frame is the settled layout; frame 0 would be empty). */
export async function renderCard(kind: CardKind, props: Record<string, unknown>, outMp4: string, outPng: string, size: { width: number; height: number; fps: number; durationS: number }, root = process.cwd()): Promise<void> {
  const logo = typeof props.logo === "string" && props.logo && !props.logo.startsWith("_in/") ? await stageAsset(props.logo, root) : props.logo;
  const full = { ...props, logo, ...size };
  await renderRemotion({ composition: COMPOSITION[kind], props: full, out: outMp4 }, root);
  await renderRemotion({ composition: COMPOSITION[kind], props: full, out: outPng, still: true, frame: Math.max(0, Math.round(size.durationS * size.fps) - 1) }, root);
}

/** One label painted onto a blank (or misprinted) label in a still: a clean patch with the photo's light, and the given lines. */
export type LabelBox = { x: number; y: number; w: number; h: number; rotate?: number; fill?: string; radius?: number; ink?: string; blur?: number; lines: Array<{ text: string; size: number; weight?: number }> };
/** Default label lines sized to the box: product name large, a short second line small. */
export function labelLines(w: number, name: string, second?: string): LabelBox["lines"] {
  return [{ text: name, size: Math.round(w * 0.105), weight: 900 }, ...(second ? [{ text: second, size: Math.round(w * 0.05), weight: 700 }] : [])];
}
/** Paint label text onto a still (models never write text). Writes a PNG the same size as the image. */
export async function renderLabelStill(image: string, labels: LabelBox[], out: string, size: { width: number; height: number }, root = process.cwd()): Promise<void> {
  const staged = await stageAsset(image, root);
  await renderRemotion({ composition: "LabelStill", props: { image: staged, labels, ...size }, out, still: true }, root);
}
