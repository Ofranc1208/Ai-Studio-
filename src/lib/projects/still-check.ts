/**
 * Advisory still QA: (1) RapidOCR looks for painted letters; (2) the small
 * vision model (Luna) compares the still with its own shot: the description,
 * MUST KEEP, MUST NOT APPEAR, the props it names and its cast. The result is a
 * report saved on the shot's candidate for the owner. It never approves,
 * rejects or remakes anything, and a check that could not run is recorded as
 * not checked, never as a pass.
 */
import { openAiResponse, visionJpeg } from "@/lib/cost/providers";
import { JOB_LIMITS, modelForJob } from "@/lib/director/llm";
import { isOpenAiEnabled } from "@/lib/openai";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { shotLocks } from "./continuity";
import { startImageApproved } from "./refs";
import type { AutoCheck, Project, Shot } from "./schema";
import { readProject, writeProject } from "./store";
import { ocrAvailable, textInVideo } from "./text-check";

export type ObjectVerdict = { ok: boolean; seen: string; problems: string[]; error?: boolean };
export type StillCheck = { shotId: string; file: string; text: string[]; object: ObjectVerdict | null; result: AutoCheck };
export type StillCheckDeps = {
  findText: ((file: string) => Promise<string[]>) | null;
  judge: ((file: string, ask: string, projectId: string) => Promise<ObjectVerdict>) | null;
};

/** What a still is judged against: only its own shot. */
export type StillBrief = { description: string; mustKeep: string[]; mustNotAppear: string[]; props: string[]; cast: string | null };

export function stillBrief(p: Pick<Project, "cast" | "shots" | "continuity" | "locations">, s: Shot): StillBrief {
  const L = shotLocks(p, s);
  return { description: s.imagePrompt.slice(0, 1200), mustKeep: L.mustKeep, mustNotAppear: L.mustNotAppear, props: L.props.map((x) => (x.note ? `${x.name} (${x.note})` : x.name)), cast: L.actor.actorId };
}

/** The flags the judge answers, built from the shot (no topic, product or brand assumptions). */
export function stillFlags(b: StillBrief): Record<string, string> {
  return {
    wrongObject: "an object the description names is visibly the wrong kind of item",
    ...(b.mustNotAppear.length ? { mustNotAppear: `any of these is visible: ${b.mustNotAppear.join("; ")}` } : {}),
    ...(b.mustKeep.length ? { mustKeepMissing: `any of these is missing or changed: ${b.mustKeep.join("; ")}` } : {}),
    ...(b.props.length ? { propWrong: `a named prop is missing or clearly different: ${b.props.join("; ")}` } : {}),
    extraPeople: b.cast ? "a person, or part of one, other than the one cast member, that the description does not ask for" : "a person, or part of one, that the description does not ask for",
    ...(b.cast ? { castRepeated: "the cast member appears more than once (for example also on a screen or poster)" } : {}),
    printedText: "readable words, brand names or logos, other than words the description quotes",
  };
}

/** What the vision check is asked about one still. */
export function objectAsk(b: StillBrief): string {
  const flags = stillFlags(b);
  return [
    `The still is meant to show: ${b.description}`,
    "Answer each flag true only when it is clearly visible. Ignore pose, arrangement and composition differences from the description.",
    ...Object.entries(flags).map(([k, v]) => `- ${k}: ${v}`),
    `Reply with JSON only: {"seen": "<what the still actually shows>", ${Object.keys(flags).map((k) => `"${k}": bool`).join(", ")}, "note": "<short reason for any true flag>"}`,
  ].join("\n");
}

/** OCR lines that are words the description itself quotes are not stray text. */
export function strayText(lines: string[], description: string): string[] {
  const key = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const quoted = new Set([...description.matchAll(/["“]([^"”]+)["”]/g)].map((m) => key(m[1]!)));
  return lines.filter((l) => !quoted.has(key(l)));
}

export function parseVerdict(reply: string, flags: string[]): ObjectVerdict {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, seen: "", problems: ["vision check gave no answer"], error: true };
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const hit = flags.filter((k) => j[k] === true);
    const problems = hit.length ? [`${hit.join(", ")}${j.note ? `: ${String(j.note)}` : ""}`] : [];
    return { ok: !hit.length, seen: String(j.seen ?? ""), problems };
  } catch {
    return { ok: false, seen: "", problems: ["vision check gave no answer"], error: true };
  }
}

/** Vision judge on the OpenAI Responses API (the small "scoring" model), on the project's AI budget. */
export async function openAiJudge(file: string, ask: string, projectId: string): Promise<ObjectVerdict> {
  const { maxOutputTokens, effort } = JOB_LIMITS.scoring;
  const reply = await openAiResponse({
    scope: { projectId },
    task: "still-check",
    model: modelForJob("scoring", "openai"),
    instructions: "You are a strict photo QA checker. Judge the still only against its own description and only what is visible.",
    text: ask,
    images: [await visionJpeg(file)],
    maxOutputTokens: Math.min(maxOutputTokens, 2_000),
    effort,
  });
  return parseVerdict(reply.text, [...ask.matchAll(/^- (\w+):/gm)].map((x) => x[1]!));
}

export const DEFAULT_STILL_DEPS = (): StillCheckDeps => ({ findText: ocrAvailable() ? textInVideo : null, judge: isOpenAiEnabled() ? openAiJudge : null });

/** The current still file of a shot (or null for cards and shots without one). */
export async function stillFile(s: Shot): Promise<string | null> {
  if (!s.startImage?.id || s.startImage.kind !== "scene" || s.technique === "graphic") return null;
  const scene = await readScene(s.startImage.id).catch(() => null);
  return scene?.image?.file ? sceneFile(scene.id, scene.image.file) : null;
}

/** One still's advisory result: a failed flag or painted text is a fail; a judge that could not run is an error (never a pass). */
export function stillResult(text: string[], object: ObjectVerdict | null, at: string): AutoCheck {
  const fails = [text.length ? `painted text: ${text.slice(0, 3).join(" / ")}` : "", object && !object.ok && !object.error ? `${object.problems.join("; ")}${object.seen ? ` (shows: ${object.seen})` : ""}` : ""].filter(Boolean);
  if (object?.error) return { ok: false, error: true, why: [`not checked: ${object.problems.join("; ")}`, ...fails].join("; "), at };
  return { ok: fails.length === 0, error: false, why: fails.join("; "), at };
}

/** Check the stills that are not approved yet (or only `only`) and save each report on the shot's current candidate. */
export async function checkStills(projectId: string, deps: StillCheckDeps = DEFAULT_STILL_DEPS(), only?: string[]): Promise<StillCheck[]> {
  const p = await readProject(projectId);
  const out: StillCheck[] = [];
  const at = new Date().toISOString();
  for (const s of p.shots) {
    if (only ? !only.includes(s.id) : await startImageApproved(p, s)) continue;
    const file = await stillFile(s);
    if (!file) continue;
    const brief = stillBrief(p, s);
    const text = strayText(deps.findText ? await deps.findText(file).catch(() => []) : [], brief.description);
    const object = deps.judge ? await deps.judge(file, objectAsk(brief), projectId).catch((e: unknown): ObjectVerdict => ({ ok: false, seen: "", problems: [e instanceof Error ? e.message : String(e)], error: true })) : null;
    out.push({ shotId: s.id, file, text, object, result: stillResult(text, object, at) });
  }
  if (out.length) {
    const fresh = await readProject(projectId);
    const shots = fresh.shots.map((s) => {
      const r = out.find((x) => x.shotId === s.id);
      if (!r) return s;
      const k = s.candidates.map((c) => c.kind === "scene" && c.id === s.startImage?.id).lastIndexOf(true);
      return k < 0 ? s : { ...s, candidates: s.candidates.map((c, i) => (i === k ? { ...c, stillCheck: r.result } : c)) };
    });
    const detail = out.map((r) => `${r.shotId}: ${r.result.error ? "not checked" : r.result.ok ? "ok" : r.result.why}`).join("; ");
    await writeProject({ ...fresh, shots, history: [...fresh.history, { at, event: "still_check", detail }] });
  }
  return out;
}

export type StillQa = { passed: string[]; flagged: { shotId: string; why: string }[]; notChecked: { shotId: string; why: string }[] };

/** Advisory still QA for Draft: check and report; the owner decides what to remake. */
export async function qaStills(projectId: string, deps: StillCheckDeps = DEFAULT_STILL_DEPS()): Promise<StillQa> {
  if (!deps.findText && !deps.judge) return { passed: [], flagged: [], notChecked: [] };
  const checks = await checkStills(projectId, deps);
  return {
    passed: checks.filter((c) => c.result.ok).map((c) => c.shotId),
    flagged: checks.filter((c) => !c.result.ok && !c.result.error).map((c) => ({ shotId: c.shotId, why: c.result.why })),
    notChecked: checks.filter((c) => c.result.error).map((c) => ({ shotId: c.shotId, why: c.result.why })),
  };
}
