/**
 * The orchestrator for the modular intelligence tasks (mode B; the single-pass Director in
 * director/llm.ts stays as mode A1 for the benchmark).
 *
 * - State: a task is fresh when its last run succeeded on the input it would get now (same
 *   project facts, same upstream outputs, same version, model and knowledge cards). A task whose
 *   upstream is not fresh waits. Nothing is reconstructed: runs are stored as they happened.
 * - Repair: running one task changes only its own output; its dependents then read as stale and
 *   are re-run on request. Tasks that do not depend on it are untouched.
 * - Budget: every call goes through the budget guard (cost/ledger.ts) with its run id and attempt.
 *   Before a pipeline run the worst case of every task still to run is checked against the video's
 *   maximum; a run that could exceed it is refused before any call.
 * - Apply: the fresh outputs are assembled into one Director document and applied through the same
 *   path as a paste (merge, project checks, scene checks), as a preview first.
 */
import { appendFile, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import { importDirectorDoc, type DirectorResult } from "@/lib/director/apply";
import { validateDirectorDoc, type DirectorDoc, type ParsedShot, type ParsedStoryScene } from "@/lib/director/parse";
import { directorContext } from "@/lib/director/profiles";
import { DEFAULT_BUDGET, ledgerTotals, productionSpentUsd, readLedger, type Scope } from "@/lib/cost/ledger";
import { estimateTokens, priceOf, worstCase, type Usage } from "@/lib/cost/pricing";
import { openAiStructured } from "@/lib/cost/providers";
import { selectCards, type CardSelection } from "@/lib/knowledge/cards";
import { emptyState } from "@/lib/production/contract";
import { loadFacts } from "@/lib/production/plan";
import type { Project } from "@/lib/projects/schema";
import { scriptPins } from "@/lib/projects/script-review";
import { productionIntent } from "@/lib/projects/production-intent";
import { requireApprovedBrief } from "@/lib/projects/research-files/persist";
import { projectFile, readProject } from "@/lib/projects/store";
import { effectiveApproval } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { LAYER_MODEL, modelForLayer } from "./models";
import { dependentsOf, outputJsonSchema, TASKS, taskOrder, type Outputs, type PlanContext, type TaskId } from "./tasks";

export const RUN_SCHEMA = "studio.task-run.v1";

export type Attempt = { attempt: number; ok: boolean; problems: string[]; error: string | null; usage: Usage | null };
export type TaskRun = {
  schema: typeof RUN_SCHEMA;
  runId: string;
  taskId: TaskId;
  version: string;
  layer: string;
  model: string;
  at: string;
  inputHash: string;
  /** Output hash of each dependency this run read. */
  upstream: Partial<Record<TaskId, string>>;
  knowledge: CardSelection["manifest"];
  status: "ok" | "failed";
  output: unknown;
  outputHash: string | null;
  problems: string[];
  attempts: Attempt[];
  /** Charged by the ledger for this run (exact or conservative); null when a charge is still outstanding. */
  costUsd: number | null;
};

export type TaskState = { id: TaskId; layer: string; model: string; state: "fresh" | "stale" | "missing" | "failed" | "waiting"; why: string; run: TaskRun | null };

const sha = (v: unknown) => createHash("sha256").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex");
const runFile = (projectId: string, id: TaskId) => projectFile(projectId, path.posix.join("intelligence", `${id}.json`));
const failureFile = (projectId: string, id: TaskId) => projectFile(projectId, path.posix.join("intelligence", `${id}.last-failure.json`));
const historyFile = (projectId: string) => projectFile(projectId, path.posix.join("intelligence", "history.jsonl"));

export async function readRun(projectId: string, id: TaskId): Promise<TaskRun | null> {
  try {
    const r = JSON.parse(await readFile(runFile(projectId, id), "utf8")) as TaskRun;
    return r.schema === RUN_SCHEMA ? r : null;
  } catch {
    return null;
  }
}

async function saveRun(projectId: string, r: TaskRun): Promise<void> {
  const prev = r.status === "failed" ? await readRun(projectId, r.taskId) : null;
  const keep = prev?.status === "ok" ? prev : null;
  // A failed rerun must not replace the last successful paid output. The failure is recorded beside it.
  await writeJsonAtomic(runFile(projectId, r.taskId), keep ?? r);
  if (keep) await writeJsonAtomic(failureFile(projectId, r.taskId), { at: r.at, problems: r.problems });
  if (r.status === "ok") await rm(failureFile(projectId, r.taskId), { force: true });
  await mkdir(path.dirname(historyFile(projectId)), { recursive: true });
  await appendFile(historyFile(projectId), `${JSON.stringify({ ...r, output: undefined, keptPrevious: Boolean(keep) })}\n`, "utf8");
}

async function laterFailure(projectId: string, id: TaskId, run: TaskRun): Promise<string> {
  try {
    const note = JSON.parse(await readFile(failureFile(projectId, id), "utf8")) as { at?: string; problems?: string[] };
    if (!note.at || note.at <= run.at) return "";
    const why = (note.problems ?? []).join(" ") || "the reply was not usable";
    return ` A later rerun failed and this result was kept: ${why}`;
  } catch {
    return "";
  }
}

/** Keep a note only when it says something. An empty note must not change an older plan's size. */
function noted(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v.trim().length > 0));
}

/** What the tasks read from the project (cast, locations, props, brief, format, rules). */
export async function planContext(p: Project): Promise<PlanContext> {
  const facts = await loadFacts(p);
  const intent = await productionIntent(p.id);
  const rules = await directorContext({ brandId: p.brandId, topic: [intent.title, intent.story].filter(Boolean).join("\n"), profile: p.style.profile ?? null });
  const role = new Map(p.cast.map((c) => [c.actorId, c.role]));
  return {
    brief: {
      topic: p.brief.topic,
      ...(intent.approved ? { story: intent.story } : {}),
      ...(!intent.approved && intent.story ? { unreviewedStory: intent.story } : {}),
      ...(intent.ownerDirection ? { ownerDirection: intent.ownerDirection } : {}),
      ...(intent.discoveries.length ? { discoveries: intent.discoveries } : {}),
      ...(intent.centralMessage ? { briefMessage: intent.centralMessage } : {}),
      ...(intent.limits.length ? { limits: intent.limits } : {}),
      audience: p.brief.audience,
      objective: p.objective,
      takeaway: p.brief.takeaway,
      cta: p.brief.cta,
      disclaimer: p.brief.disclaimer,
      facts: p.brief.claims.filter((c) => c.verified === true && c.provenance === "owner").map((c) => ({ id: c.id ?? "", text: factLine(c), source: c.source, verified: true })),
    },
    format: { durationS: p.format.durationS, maxCutS: p.format.maxCutS, width: p.format.width, height: p.format.height },
    cast: facts.actors.filter((a) => p.cast.some((c) => c.actorId === a.id)).map((a) => ({ id: a.id, name: a.displayName, identity: a.casting.promptIdentity, role: role.get(a.id) ?? "", ...noted({ vibe: a.casting.vibe, goodFor: a.casting.goodFor, why: a.casting.why, avoid: a.casting.avoid, howToUse: a.casting.howToUse }) })),
    locations: facts.locations.map((l) => ({ id: l.profile.id, name: l.profile.displayName, layout: l.profile.layoutNote, lighting: l.profile.lighting, ...noted({ mood: l.profile.mood, goodFor: l.profile.goodFor.join(", "), whyItWorks: l.profile.whyItWorks, watchOut: l.profile.watchOut }) })),
    props: p.continuity.props.map((x) => ({ id: x.id, name: x.name, note: x.note, ...noted({ purpose: x.purpose }) })),
    rules: modeBRules(rules.text),
    lockedLines: effectiveApproval(p.script.approval, scriptPins(p)).status === "approved"
      ? p.script.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection }))
      : null,
    production: {
      lines: p.script.lines.map((l) => ({ id: l.id, narration: l.narration })),
      beats: p.beats.map((b) => ({ id: b.id, purpose: b.purpose, lineIds: b.lineIds })),
      shots: p.shots.map((s) => ({ id: s.id, beat: s.beat, imagePrompt: s.imagePrompt, motionPrompt: s.motionPrompt, onScreenText: s.onScreenText, durationS: s.durationS, lineIds: s.lineIds })),
    },
  };
}

function factLine(claim: { text: string; note?: string; attribution?: string; support?: string }): string {
  const tagged = claim.note?.match(/support:(direct|partial|conflict|unsupported)/)?.[1];
  const support = claim.support || tagged;
  const parts = [claim.attribution?.trim(), support && support !== "direct" ? support : ""].filter(Boolean);
  return parts.length ? `${claim.text} (${parts.join("; ")})` : claim.text;
}

/** Mode B is not a Director paste. Drop the instruction to write a PROJECT block. */
function modeBRules(text: string): string {
  return text.replace(/ \(write "MAX CUT: [^"]+" in the PROJECT block\)/g, ". Do not write a PROJECT block");
}

type Prepared = { input: Record<string, unknown>; inputHash: string; cards: CardSelection; upstream: Partial<Record<TaskId, string>> };

function prepare(id: TaskId, ctx: PlanContext, runs: Partial<Record<TaskId, TaskRun>>): Prepared {
  const t = TASKS[id];
  const up: Partial<Outputs> = {};
  const upstream: Partial<Record<TaskId, string>> = {};
  for (const d of t.deps) {
    (up as Record<string, unknown>)[d] = runs[d]!.output;
    upstream[d] = runs[d]!.outputHash!;
  }
  const input = t.input(ctx, up);
  const cards = selectCards(t.layer, t.knowledge);
  const inputHash = sha({ task: id, version: t.version, model: LAYER_MODEL[t.layer], knowledge: cards.manifest, rules: t.rules ? ctx.rules : "", input });
  return { input, inputHash, cards, upstream };
}

/** Every task's state, in dependency order. Reads only. */
export async function taskStates(projectId: string): Promise<TaskState[]> {
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const runs: Partial<Record<TaskId, TaskRun>> = {};
  const fresh = new Set<TaskId>();
  const out: TaskState[] = [];
  for (const id of taskOrder()) {
    const t = TASKS[id];
    const run = await readRun(projectId, id);
    if (run) runs[id] = run;
    const base = { id, layer: t.layer, model: LAYER_MODEL[t.layer], run };
    const notReady = t.deps.filter((d) => !fresh.has(d));
    if (notReady.length) { out.push({ ...base, state: "waiting", why: `Waits for ${notReady.join(", ")}.` }); continue; }
    if (!run) { out.push({ ...base, state: "missing", why: "Not run yet." }); continue; }
    if (run.status === "failed") { out.push({ ...base, state: "failed", why: run.problems.join(" ") || "The last run failed." }); continue; }
    const now = prepare(id, ctx, runs);
    if (now.inputHash !== run.inputHash) {
      const changed = t.deps.filter((d) => run.upstream[d] !== runs[d]?.outputHash);
      out.push({ ...base, state: "stale", why: changed.length ? `${changed.join(", ")} changed since this ran.` : "The project facts, the task version, the model or its knowledge changed since this ran." });
      continue;
    }
    fresh.add(id);
    const kept = await laterFailure(projectId, id, run);
    out.push({ ...base, state: "fresh", why: `Ran ${run.at.slice(0, 16).replace("T", " ")} on ${run.model}.${kept}` });
  }
  return out;
}

async function runCost(scope: Scope, runId: string): Promise<number | null> {
  const entries = await readLedger(scope);
  const ids = new Set(entries.filter((e) => e.kind === "reserve" && e.runId === runId).map((e) => e.id));
  const settles = entries.filter((e) => e.kind === "settle" && ids.has(e.id));
  if (settles.length < ids.size) return null;
  return settles.reduce((a, e) => a + (e.kind === "settle" ? e.chargedUsd : 0), 0);
}

export type RunDeps = { doFetch?: typeof fetch; at?: string };

/**
 * Run one task (also the single-task repair): its dependencies must be fresh. Retries only on an
 * invalid reply (schema or validation problems), with the problems fed back; a provider or budget
 * refusal stops the run. Each attempt is a separately charged call.
 */
export async function runTask(projectId: string, id: TaskId, deps: RunDeps = {}): Promise<TaskRun> {
  await requireApprovedBrief(projectId);
  const states = await taskStates(projectId);
  const t = TASKS[id];
  const blocking = t.deps.filter((d) => states.find((s) => s.id === d)!.state !== "fresh");
  if (blocking.length) throw new StudioError("validation", `Run ${blocking.join(", ")} first: ${id} reads ${blocking.length > 1 ? "their" : "its"} output.`);
  const model = await modelForLayer(t.layer);
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const runs: Partial<Record<TaskId, TaskRun>> = {};
  for (const d of t.deps) runs[d] = (await readRun(projectId, d))!;
  const prep = prepare(id, ctx, runs);
  const up = Object.fromEntries(t.deps.map((d) => [d, runs[d]!.output])) as Partial<Outputs>;
  const instructions = [t.instructions, t.rules ? ctx.rules : "", `# Knowledge\n${prep.cards.text}`].filter(Boolean).join("\n\n");
  const text = JSON.stringify(prep.input);
  const runId = randomUUID();
  const scope: Scope = { projectId };
  const attempts: Attempt[] = [];
  let output: unknown = null;
  let problems: string[] = [];
  for (let attempt = 1; attempt <= 1 + t.retries; attempt++) {
    const feedback = problems.length ? `\n\nYour previous reply had these problems; fix them and reply again in full:\n- ${problems.join("\n- ")}` : "";
    let reply: { json: unknown; usage: Usage | null };
    try {
      reply = await openAiStructured({ scope, task: `intelligence:${id}`, model, instructions, text: text + feedback, schema: outputJsonSchema(id), name: id, maxOutputTokens: t.maxOutputTokens, effort: t.effort, attempt, runId }, deps.doFetch);
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      attempts.push({ attempt, ok: false, problems: [], error, usage: null });
      problems = [error];
      output = null;
      break;
    }
    const parsed = t.output.safeParse(reply.json);
    problems = parsed.success ? (t.validate as (o: unknown, c: PlanContext, u: Partial<Outputs>) => string[])(parsed.data, ctx, up) : parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`);
    attempts.push({ attempt, ok: problems.length === 0, problems, error: null, usage: reply.usage });
    output = parsed.success ? parsed.data : null;
    if (!problems.length) break;
  }
  const ok = attempts.at(-1)?.ok === true;
  const run: TaskRun = {
    schema: RUN_SCHEMA, runId, taskId: id, version: t.version, layer: t.layer, model, at: deps.at ?? new Date().toISOString(),
    inputHash: prep.inputHash, upstream: prep.upstream, knowledge: prep.cards.manifest,
    status: ok ? "ok" : "failed", output: ok ? output : null, outputHash: ok ? sha(output) : null, problems: ok ? [] : problems, attempts,
    costUsd: await runCost(scope, runId),
  };
  await saveRun(projectId, run);
  return run;
}

export type PlanEstimate = {
  tasks: Array<{ id: TaskId; model: string; worstUsd: number; worstWithRetriesUsd: number; inputKnown: boolean }>;
  worstUsd: number;
  worstWithRetriesUsd: number;
  spentUsd: number;
  outstandingUsd: number;
  targetUsd: number;
  maxUsd: number;
};

/** Upper bound of what running every task that is not fresh could cost, before calling anything. */
export async function estimatePlan(projectId: string): Promise<PlanEstimate> {
  const states = await taskStates(projectId);
  const p = await readProject(projectId);
  const ctx = await planContext(p);
  const tasks: PlanEstimate["tasks"] = [];
  for (const s of states.filter((x) => x.state !== "fresh")) {
    const t = TASKS[s.id];
    const price = priceOf("openai", LAYER_MODEL[t.layer]);
    if (!price) throw new StudioError("validation", `No known price for ${LAYER_MODEL[t.layer]}.`);
    const inputKnown = t.deps.every((d) => states.find((x) => x.id === d)!.state === "fresh");
    // an upstream that has not run yet: its output is bounded by its own output cap
    const upstreamTokens = inputKnown ? 0 : t.deps.reduce((a, d) => a + TASKS[d].maxOutputTokens, 0);
    const known = inputKnown ? estimateTokens(JSON.stringify(t.input(ctx, Object.fromEntries(await Promise.all(t.deps.map(async (d) => [d, (await readRun(projectId, d))?.output]))) as Partial<Outputs>))) : estimateTokens(JSON.stringify(ctx));
    const input = known + upstreamTokens + estimateTokens(t.instructions + (t.rules ? ctx.rules : "") + selectCards(t.layer, t.knowledge).text + JSON.stringify(outputJsonSchema(s.id)));
    const worstUsd = worstCase(price, input, t.maxOutputTokens);
    tasks.push({ id: s.id, model: LAYER_MODEL[t.layer], worstUsd, worstWithRetriesUsd: worstUsd * (1 + t.retries), inputKnown });
  }
  const totals = await ledgerTotals({ projectId });
  return { tasks, worstUsd: tasks.reduce((a, x) => a + x.worstUsd, 0), worstWithRetriesUsd: tasks.reduce((a, x) => a + x.worstWithRetriesUsd, 0), spentUsd: productionSpentUsd(totals.byTask, totals.spentUsd), outstandingUsd: totals.outstandingUsd, targetUsd: DEFAULT_BUDGET.targetUsd, maxUsd: DEFAULT_BUDGET.maxUsd };
}

/** Run every task that is not fresh, in order; stops at the first failure. Refused up front when it could exceed the maximum. */
export async function runPlan(projectId: string, deps: RunDeps = {}): Promise<{ ran: TaskRun[]; states: TaskState[] }> {
  await requireApprovedBrief(projectId);
  const est = await estimatePlan(projectId);
  if (est.spentUsd + est.outstandingUsd + est.worstUsd > est.maxUsd + 1e-9) {
    throw new StudioError("validation", `Running ${est.tasks.map((t) => t.id).join(", ")} could cost up to $${est.worstUsd.toFixed(2)}; with $${(est.spentUsd + est.outstandingUsd).toFixed(2)} already spent or reserved that could pass the $${est.maxUsd.toFixed(2)} maximum for this video. Nothing was called.`);
  }
  const ran: TaskRun[] = [];
  for (const id of taskOrder()) {
    const s = (await taskStates(projectId)).find((x) => x.id === id)!;
    if (s.state === "fresh") continue;
    const r = await runTask(projectId, id, deps);
    ran.push(r);
    if (r.status !== "ok") break;
  }
  return { ran, states: await taskStates(projectId) };
}

/** The tasks a repair of `id` will make stale (for the owner, before re-running it). */
export const affectedBy = (id: TaskId): TaskId[] => dependentsOf(id);

const T2I = "z-image-turbo-portrait";

/** One Director document from the fresh outputs of concept, story, scenes and shots. */
export function assemblePlan(o: Pick<Outputs, "concept" | "story" | "scenes" | "shots">): DirectorDoc {
  const hook = o.concept.hooks[o.concept.chosenHook - 1]?.line;
  const masters = new Map<string, string>();
  for (const s of o.shots.shots) if (s.role === "scene-master" && !masters.has(s.sceneId)) masters.set(s.sceneId, s.id);
  const location = new Map(o.scenes.scenes.map((s) => [s.id, s.locationId]));
  const storyScenes: ParsedStoryScene[] = o.scenes.scenes.map((s, k) => ({
    id: s.id, order: k + 1, title: s.title, purpose: s.purpose, locationId: s.locationId, setting: s.setting, timeOfDay: s.timeOfDay, lighting: s.lighting, environment: s.environment,
    cast: s.cast.map((c) => ({ actorId: c.actorId, wardrobeId: null, wardrobe: c.wardrobe, appearance: "", position: c.position })),
    props: s.props, blocking: s.blocking, masterShotId: masters.get(s.id) ?? null,
  }));
  const shots: ParsedShot[] = o.shots.shots.map((s, k) => ({
    order: k + 1, id: s.id, source: "SHOT", beat: s.beat, technique: s.technique, durationS: s.durationS, lineIds: s.lineIds, claimIds: s.claimIds, onScreenText: s.onScreenText,
    camera: s.camera, refs: { characterId: s.character, voiceId: null, masterIds: [] }, imagePrompt: s.imagePrompt, motionPrompt: s.motionPrompt, negativePrompt: "", notes: "",
    startImage: null,
    // one rule for every shot: text to image, and the planner routes to the edit recipe when an approved reference can set the canvas
    recipeId: s.technique === "graphic" ? null : T2I, seed: null, referenceFile: null, motionRecipeId: null,
    mustKeep: s.mustKeep, mustNotAppear: s.mustNotAppear,
    lock: { props: s.props, ...(location.get(s.sceneId) ? { setId: location.get(s.sceneId)! } : {}) },
    contract: { sceneId: s.sceneId, link: s.link, start: { ...emptyState(), ...s.start }, end: { ...emptyState(), ...s.end }, performance: s.performance, clipS: s.clipS },
  }));
  const doc: DirectorDoc = {
    beats: o.story.beats.map((b) => ({ id: b.id, purpose: b.purpose, change: b.change, question: b.question, reveal: b.reveal, withhold: b.withhold, lineIds: b.lineIds })),
    project: { topic: o.concept.topic, audience: o.concept.audience, takeaway: o.concept.takeaway, ...(hook ? { hook } : {}) },
    hookOptions: o.concept.hooks.map((h) => h.line),
    claims: o.story.claims,
    lines: o.story.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection })),
    shots, storyScenes, cuts: null, errors: [], warnings: [], unknown: [], ignoredLines: 0,
  };
  validateDirectorDoc(doc);
  return doc;
}

/** Preview (dryRun) or apply the plan the fresh task outputs make. */
export async function applyPlan(projectId: string, opts: { dryRun: boolean; at?: string }): Promise<DirectorResult> {
  await requireApprovedBrief(projectId);
  const states = await taskStates(projectId);
  const need: TaskId[] = ["concept", "story", "scenes", "shots"];
  const notFresh = need.filter((id) => states.find((s) => s.id === id)!.state !== "fresh");
  if (notFresh.length) throw new StudioError("validation", `Run ${notFresh.join(", ")} first: the plan is built from fresh outputs only.`);
  const out = Object.fromEntries(need.map((id) => [id, states.find((s) => s.id === id)!.run!.output])) as Pick<Outputs, "concept" | "story" | "scenes" | "shots">;
  return importDirectorDoc(projectId, assemblePlan(out), { dryRun: opts.dryRun, at: opts.at, event: "intelligence_applied" });
}
