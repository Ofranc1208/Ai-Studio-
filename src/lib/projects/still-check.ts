/**
 * Still QA before a still is approved or animated: (1) RapidOCR looks for
 * painted letters (the image model sometimes prints a prompt phrase or a brand
 * name on packaging); (2) a small vision call checks the still shows the right
 * kind of object (supplement bottles, not wine) and none of the known tells
 * (steam, extra people, printed brand names). Failing stills are rejected with
 * the reason, so Draft remakes them instead of animating them.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { modelForJob } from "@/lib/director/llm";
import { isOpenAiEnabled } from "@/lib/openai";
import { resolveFfmpeg } from "@/lib/editor/media";
import { decide } from "@/lib/quality/approval";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { IMAGE_PIN, startImageApproved } from "./refs";
import type { Shot } from "./schema";
import { readProject, writeProject } from "./store";
import { ocrAvailable, textInVideo } from "./text-check";
import { productName } from "./context";

export type ObjectVerdict = { ok: boolean; seen: string; problems: string[] };
export type StillCheck = { shotId: string; file: string; text: string[]; object: ObjectVerdict | null; ok: boolean; why: string };
export type StillCheckDeps = {
  findText: ((file: string) => Promise<string[]>) | null;
  judge: ((file: string, ask: string) => Promise<ObjectVerdict>) | null;
};

/** The only things a still fails for (composition nitpicks are left to the reviewer). */
export const STILL_FLAGS = {
  wrongObject: "an object the description names is visibly the wrong kind of item for the topic (for example wine, beverage or water bottles where supplement bottles are meant)",
  steam: "steam, smoke or vapor anywhere",
  extraPeople: "a person, or part of one, other than the single presenter the description names (any person when it names none)",
  printedText: "readable words, brand names or logos printed on products, screens or walls (the product's own name label, when allowed below, is fine; a garbled, misspelled or extra-word label is not)",
  presenterWrong: "when the description names a presenter: she or he appears more than once (for example also on a screen or poster), or is not the large main subject of the frame",
} as const;
export type StillFlag = keyof typeof STILL_FLAGS;

/** What the vision check is asked about one still. */
export function objectAsk(shot: Pick<Shot, "imagePrompt" | "refs">, topic: string): string {
  const named = shot.imagePrompt.split(/(?<=[.!?])\s/)[0]!.slice(0, 400);
  const label = productName(topic);
  return [
    `Video topic: ${topic || "(none)"}.`,
    `The still is meant to show: ${named}`,
    label ? `Allowed text: a supplement bottle label that reads exactly ${label} (spelled correctly, nothing else legible on it). Any other words, or a garbled label, count as printedText.` : "",
    "Answer each flag true only when it is clearly visible. Ignore pose, arrangement and composition differences from the description.",
    ...Object.entries(STILL_FLAGS).map(([k, v]) => `- ${k}: ${v}`),
    'Reply with JSON only: {"seen": "<what the main product actually is>", "wrongObject": bool, "steam": bool, "extraPeople": bool, "printedText": bool, "presenterWrong": bool, "note": "<short reason for any true flag>"}',
  ].filter(Boolean).join("\n");
}

/** OCR lines that are only the allowed product name are not painted text. */
export function strayText(lines: string[], topic: string): string[] {
  const label = productName(topic)?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return label ? lines.filter((l) => l.toLowerCase().replace(/[^a-z0-9]/g, "") !== label) : lines;
}

export function parseVerdict(reply: string): ObjectVerdict {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, seen: "", problems: ["vision check gave no answer"] };
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const flags = (Object.keys(STILL_FLAGS) as StillFlag[]).filter((k) => j[k] === true);
    const problems = flags.length ? [`${flags.join(", ")}${j.note ? `: ${String(j.note)}` : ""}`] : [];
    return { ok: !flags.length, seen: String(j.seen ?? ""), problems };
  } catch {
    return { ok: false, seen: "", problems: ["vision check gave no answer"] };
  }
}

async function smallJpeg(file: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-still-"));
  const out = path.join(dir, "s.jpg");
  await new Promise<void>((resolve, reject) => {
    const c = spawn(resolveFfmpeg().path, ["-v", "error", "-y", "-i", file, "-vf", "scale=-2:768", "-q:v", "4", out], { windowsHide: true });
    c.on("close", (code) => (code === 0 ? resolve() : reject(new Error("could not shrink the still"))));
  });
  return readFile(out);
}

/** Vision judge on the OpenAI Responses API (the small "scoring" model). */
export async function openAiJudge(file: string, ask: string): Promise<ObjectVerdict> {
  const img = (await smallJpeg(file)).toString("base64");
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(120_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: modelForJob("scoring", "openai"),
      instructions: "You are a strict photo QA checker for product B-roll stills. Judge only what is visible.",
      input: [{ role: "user", content: [{ type: "input_text", text: ask }, { type: "input_image", image_url: `data:image/jpeg;base64,${img}` }] }],
      max_output_tokens: 2_000,
      reasoning: { effort: "low" },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { output_text?: string; output?: { type?: string; content?: { text?: string }[] }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(`vision check: OpenAI ${r.status}: ${j.error?.message ?? "request failed"}`);
  const text = j.output_text ?? (j.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("\n");
  return parseVerdict(text);
}

export const DEFAULT_STILL_DEPS = (): StillCheckDeps => ({ findText: ocrAvailable() ? textInVideo : null, judge: isOpenAiEnabled() ? openAiJudge : null });

/** The current still file of a shot (or null for cards and shots without one). */
export async function stillFile(s: Shot): Promise<string | null> {
  if (!s.startImage?.id || s.startImage.kind !== "scene" || s.technique === "graphic") return null;
  const scene = await readScene(s.startImage.id).catch(() => null);
  return scene?.image?.file ? sceneFile(scene.id, scene.image.file) : null;
}

/** Check the pending stills (or only `only`); reject failing ones with the reason. */
export async function checkStills(projectId: string, deps: StillCheckDeps = DEFAULT_STILL_DEPS(), only?: string[]): Promise<StillCheck[]> {
  const p = await readProject(projectId);
  const out: StillCheck[] = [];
  for (const s of p.shots) {
    if (only ? !only.includes(s.id) : await startImageApproved(p, s)) continue;
    const file = await stillFile(s);
    if (!file) continue;
    const text = strayText(deps.findText ? await deps.findText(file).catch(() => []) : [], p.brief.topic);
    const object = deps.judge ? await deps.judge(file, objectAsk(s, p.brief.topic)).catch((e: unknown) => ({ ok: true, seen: "", problems: [], error: String(e) }) as ObjectVerdict) : null;
    const why = [text.length ? `painted text: ${text.slice(0, 3).join(" / ")}` : "", object && !object.ok ? `${object.problems.join("; ")}${object.seen ? ` (shows: ${object.seen})` : ""}` : ""].filter(Boolean).join("; ");
    out.push({ shotId: s.id, file, text, object, ok: !why, why });
  }
  const bad = out.filter((c) => !c.ok);
  if (bad.length) {
    const fresh = await readProject(projectId);
    const at = new Date().toISOString();
    const shots = fresh.shots.map((s) => {
      const b = bad.find((x) => x.shotId === s.id);
      return b ? { ...s, imageApproval: decide({ decision: "reject", by: "Studio auto-check", notes: `Still check failed: ${b.why}. Remake it.`, pins: { [IMAGE_PIN]: s.startImage?.sha256 ?? "" }, at }) } : s;
    });
    await writeProject({ ...fresh, shots, history: [...fresh.history, { at, event: "still_check", detail: bad.map((b) => `${b.shotId}: ${b.why}`).join("; ") }] });
  }
  return out;
}

export type StillQa = { passed: string[]; failed: { shotId: string; why: string }[]; remade: string[] };

/**
 * Check pending stills; remake each failing one (hard cap MAX_STILL_REMAKES
 * over all versions ever made, old versions kept) and check again. Whatever still fails stays
 * rejected with its reason for a person to look at.
 */
/** Remakes a failing still gets, ever: the first image plus one remake is two attempts; then a person decides. */
export const MAX_STILL_REMAKES = 1;
/** May this shot be remade? `version` counts every version ever made (earlier runs and hand remakes too); `remadeNow` counts this run. */
export function remakeAllowed(version: number, remadeNow: number, max = MAX_STILL_REMAKES): boolean {
  return remadeNow < max && version < 1 + max;
}

export async function qaStills(projectId: string, opts: { remake: (shotId: string) => Promise<unknown>; deps?: StillCheckDeps; attempts?: number; cancelled?: () => boolean; onProgress?: (msg: string) => void }): Promise<StillQa> {
  const max = Math.min(opts.attempts ?? MAX_STILL_REMAKES, MAX_STILL_REMAKES);
  const count = new Map<string, number>();
  const deps = opts.deps ?? DEFAULT_STILL_DEPS();
  if (!deps.findText && !deps.judge) return { passed: [], failed: [], remade: [] };
  let checks = await checkStills(projectId, deps);
  const passed = checks.filter((c) => c.ok).map((c) => c.shotId);
  const remade: string[] = [];
  let failing = checks.filter((c) => !c.ok);
  for (let n = 0; n < max && failing.length && !opts.cancelled?.(); n++) {
    const capped = new Set<string>();
    for (const f of failing) {
      if (opts.cancelled?.()) break;
      // the cap counts every version ever made (earlier runs and hand remakes too)
      const sh = (await readProject(projectId)).shots.find((x) => x.id === f.shotId);
      const v = sh?.startImage?.id ? (await readScene(sh.startImage.id).catch(() => null))?.version ?? 1 : 1;
      if (!remakeAllowed(v, count.get(f.shotId) ?? 0, max)) { capped.add(f.shotId); continue; }
      opts.onProgress?.(`remaking ${f.shotId} (${f.why})`);
      count.set(f.shotId, (count.get(f.shotId) ?? 0) + 1);
      await opts.remake(f.shotId);
      remade.push(f.shotId);
    }
    const retry = failing.filter((f) => !capped.has(f.shotId));
    if (!retry.length) break;
    checks = [...(await checkStills(projectId, deps, retry.map((f) => f.shotId))), ...failing.filter((f) => capped.has(f.shotId))];
    passed.push(...checks.filter((c) => c.ok).map((c) => c.shotId));
    failing = checks.filter((c) => !c.ok);
  }
  return { passed, failed: failing.map((f) => ({ shotId: f.shotId, why: f.why })), remade };
}
