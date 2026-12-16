/**
 * The modular intelligence tasks (mode B). Each task has one job, typed inputs and a strict output
 * schema, the contract fields it owns, the tasks it depends on, semantic validation, its layer
 * (and so its model), an output budget, a retry count and a version. Inputs are built only from the
 * project and the outputs of the tasks it depends on, so a task's input hash changes exactly when
 * something it reads changes: re-running one task invalidates its dependents and nothing else.
 *
 * Tasks write no files: the orchestrator stores their runs and assembles the plan, which is applied
 * through the same Director document path as a paste (director/apply.ts).
 */
import { z } from "zod/v4";
import type { KnowledgeTask, Layer } from "@/lib/knowledge/cards";
import { SHOT_LINKS, ShotStateSchema, StorySceneSchema } from "@/lib/production/contract";
import type { Effort } from "@/lib/cost/providers";

export const TASK_IDS = ["concept", "story", "scenes", "shots", "review"] as const;
export type TaskId = (typeof TASK_IDS)[number];

/** What a task reads besides its dependencies' outputs (built by the orchestrator from the project). */
export type PlanContext = {
  brief: { topic: string; story?: string; unreviewedStory?: string; ownerDirection?: string; discoveries?: string[]; briefMessage?: string; limits?: string[]; audience: string; objective: string; takeaway: string; cta: string; disclaimer: string; facts: Array<{ id: string; text: string; source: string; verified: boolean }> };
  format: { durationS: number; maxCutS: number; width: number; height: number };
  cast: Array<{ id: string; name: string; identity: string; role: string; vibe?: string; goodFor?: string; why?: string; avoid?: string; howToUse?: string }>;
  locations: Array<{ id: string; name: string; layout: string; lighting: string; mood?: string; goodFor?: string; whyItWorks?: string; watchOut?: string }>;
  props: Array<{ id: string; name: string; note: string; purpose?: string }>;
  /** Profile, subject and brand rules (director/profiles.ts), for the creative and review tasks. */
  rules: string;
  /** Spoken lines the owner has approved. Null until then. A story must copy these exactly. */
  lockedLines: Array<{ id: string; speaker: string | null; narration: string; voiceDirection: string }> | null;
  /** The live plan. Review reads this so a human edit makes that review stale. */
  production: { lines: Array<{ id: string; narration: string }>; beats: Array<{ id: string; purpose: string; lineIds: string[] }>; shots: Array<{ id: string; beat: string; imagePrompt: string; motionPrompt: string; onScreenText: string; durationS: number; lineIds: string[] }> };
};

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const State = z.object({ action: z.string(), positions: z.string(), expression: z.string(), props: z.array(z.object({ id: z.string(), where: z.string() })) });

export const ConceptOut = z.object({
  topic: z.string(),
  audience: z.string(),
  premise: z.string(),
  ending: z.string(),
  takeaway: z.string(),
  hooks: z.array(z.object({ type: z.string(), line: z.string(), firstFrame: z.string() })),
  chosenHook: z.number().int(),
  claimsNeeded: z.array(z.string()),
});
export const StoryOut = z.object({
  claims: z.array(z.object({ id: z.string(), text: z.string(), source: z.string(), status: z.enum(["VERIFIED", "QUALIFIED", "UNVERIFIED"]) })),
  lines: z.array(z.object({ id: z.string(), speaker: z.string().nullable(), narration: z.string(), voiceDirection: z.string(), claimIds: z.array(z.string()) })),
  /** The plot as the viewer sees it, in order, silent actions included; each beat names the lines heard over it. */
  beats: z.array(z.object({
    id: z.string(),
    purpose: z.string(),
    change: z.string(),
    question: z.string(),
    reveal: z.string(),
    withhold: z.string(),
    action: z.string(),
    lineIds: z.array(z.string()),
  })),
});
export const ScenesOut = z.object({
  scenes: z.array(z.object({
    id: ID, title: z.string(), purpose: z.string(), locationId: z.string().nullable(), setting: z.string(), timeOfDay: z.string(), lighting: z.string(), environment: z.string(),
    cast: z.array(z.object({ actorId: z.string(), wardrobe: z.string(), position: z.string() })),
    props: z.array(z.string()), blocking: z.string(), lineIds: z.array(z.string()),
  })),
});
export const ShotsOut = z.object({
  shots: z.array(z.object({
    id: ID, sceneId: z.string(), role: z.enum(["shot", "scene-master"]), link: z.enum(SHOT_LINKS), beat: z.string(),
    technique: z.enum(["talking", "still-motion", "broll-i2v", "graphic"]), durationS: z.number(), clipS: z.number().nullable(),
    lineIds: z.array(z.string()), claimIds: z.array(z.string()), character: z.string().nullable(), props: z.array(z.string()),
    camera: z.object({ size: z.string(), angle: z.string(), move: z.string() }),
    imagePrompt: z.string(), motionPrompt: z.string(), onScreenText: z.string(),
    start: State, end: State, performance: z.string(), mustKeep: z.array(z.string()), mustNotAppear: z.array(z.string()),
  })),
});
export const ReviewOut = z.object({
  scores: z.object({ facts: z.number().int(), hook: z.number().int(), story: z.number().int(), pacing: z.number().int(), visual: z.number().int(), narration: z.number().int(), brand: z.number().int() }),
  criticalFailures: z.array(z.string()),
  fixes: z.array(z.object({ task: z.enum(["concept", "story", "scenes", "shots"]), fix: z.string() })),
});
export type ConceptOutput = z.infer<typeof ConceptOut>;
export type StoryOutput = z.infer<typeof StoryOut>;
export type ScenesOutput = z.infer<typeof ScenesOut>;
export type ShotsOutput = z.infer<typeof ShotsOut>;
export type ReviewOutput = z.infer<typeof ReviewOut>;
export type Outputs = { concept: ConceptOutput; story: StoryOutput; scenes: ScenesOutput; shots: ShotsOutput; review: ReviewOutput };

export type TaskDef<K extends TaskId = TaskId> = {
  id: K;
  version: string;
  layer: Layer;
  knowledge: KnowledgeTask;
  deps: TaskId[];
  /** Contract fields this task decides (one owner per decision). */
  owns: string[];
  output: z.ZodType<Outputs[K]>;
  instructions: string;
  /** The task's input: plain data, deterministic order. */
  input: (ctx: PlanContext, up: Partial<Outputs>) => Record<string, unknown>;
  /** Semantic problems with an output (schema problems are caught before this). Empty = valid. */
  validate: (out: Outputs[K], ctx: PlanContext, up: Partial<Outputs>) => string[];
  maxOutputTokens: number;
  effort: Effort;
  retries: number;
  /** Whether the task receives the profile and brand rules. */
  rules: boolean;
};

const dupes = (xs: string[]) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
type Checkable = { safeParse: (v: unknown) => { success: true } | { success: false; error: { issues: Array<{ path: Array<string | number>; message: string }> } } };
/** What project.json would refuse on Apply (a field too long, a bad id), reported here so the task retries instead. */
function fits(label: string, schema: Checkable, value: unknown): string[] {
  const r = schema.safeParse(value);
  return r.success ? [] : r.error.issues.map((i) => `${label}: ${i.path.join(".") || "value"}: ${i.message}.`);
}
const castIds = (ctx: PlanContext) => new Set(ctx.cast.map((c) => c.id));
const propIds = (ctx: PlanContext) => new Set(ctx.props.map((p) => p.id));

const concept: TaskDef<"concept"> = {
  id: "concept", version: "4", layer: "sol", knowledge: "concept", deps: [], rules: true,
  owns: ["brief.topic", "brief.audience", "brief.takeaway", "brief.hook", "brief.hookOptions"],
  output: ConceptOut,
  instructions: "Task: the concept of one short vertical video. From the brief, name the audience, the premise (the situation and the question, not a shot list, not dialogue, not timings), the ending, and the format you were given. When brief.story is non-empty, it is the approved narrative and brief.topic is only its title. Develop that story. Do not replace it with a different premise. brief.unreviewedStory is stored text that has not been marked as the story. Do not treat it as the approved narrative. brief.ownerDirection is steering, not the story. brief.discoveries are the brief's discoveries. Keep them. Write three hooks of different types. Each hook has a line and a first frame. Choose one with chosenHook. A spoken hook is a line the audience hears. A visual hook is the first frame; the story must not be forced to speak that line. List the factual claims the story will need. Reply only with the JSON the schema describes.",
  input: (ctx) => ({ brief: ctx.brief, format: ctx.format, cast: ctx.cast.map((c) => ({ id: c.id, name: c.name, role: c.role })), locations: ctx.locations.map((l) => l.name) }),
  validate: (o) => [
    ...(o.hooks.length === 3 ? [] : [`Give exactly 3 hooks (got ${o.hooks.length}).`]),
    ...(o.chosenHook >= 1 && o.chosenHook <= o.hooks.length ? [] : [`chosenHook must be 1-${o.hooks.length}.`]),
    ...(o.topic.trim() ? [] : ["topic is empty."]),
    ...((o.premise.match(/\b\d+(?:\.\d+)?\s*s\b/gi) ?? []).length >= 2 ? ["premise reads as a shot list. State the situation and the question, not timings."] : []),
  ],
  maxOutputTokens: 6_000, effort: "medium", retries: 1,
};

const story: TaskDef<"story"> = {
  id: "story", version: "7", layer: "sol", knowledge: "story", deps: ["concept"], rules: true,
  owns: ["script.lines", "brief.claims"],
  output: StoryOut,
  instructions: "Task: the story. You are given one chosen hook (hook.line and hook.firstFrame), not the other candidates. Open on that hook. If it is a visual hook, do not force the first spoken line to repeat it. When brief.story is non-empty, the screenplay tells that approved narrative and brief.topic is only the title. Do not invent a different story. discoveries are the brief's discoveries. Do not drop them. limits are material restrictions. Keep every one. Do not drop a qualification to make a line smoother. ownerDirection is steering, not the story. If lockedLines is set, copy those lines exactly: same ids, speakers, wording, voice direction and order. Do not rewrite, shorten or replace approved speech. Otherwise write the narration or dialogue as spoken lines (ids L1, L2...), each with its speaker (a cast id, or null for a voice-over), voice direction (delivery only, never spoken) and the claims it relies on. Do not limit a line to a word count. Write the claim ledger. Then write the beats (ids B1, B2...). A beat may hold several lines or none. A silent beat is legitimate when the picture itself changes something. Each beat has one purpose, what changes, the question or feeling it leaves (empty on the last beat if it pays the question off), what is revealed, what is withheld (empty when nothing is held back), and the action the viewer sees. Every line is listed on exactly one beat. Do not force seven beats or a fixed length. The premise is not the screenplay. Reply only with the JSON the schema describes.",
  input: (ctx, up) => {
    const c = up.concept;
    const chosen = c && c.chosenHook >= 1 && c.chosenHook <= c.hooks.length ? c.hooks[c.chosenHook - 1] : null;
    return { hook: chosen ? { line: chosen.line, firstFrame: chosen.firstFrame } : null, premise: c?.premise ?? "", ending: c?.ending ?? "", audience: c?.audience ?? "", title: ctx.brief.topic, approvedStory: ctx.brief.story ?? "", discoveries: ctx.brief.discoveries ?? [], ownerDirection: ctx.brief.ownerDirection ?? "", briefMessage: ctx.brief.briefMessage ?? "", limits: ctx.brief.limits ?? [], notes: ctx.brief.objective, facts: ctx.brief.facts, lockedLines: ctx.lockedLines, cast: ctx.cast.map((x) => ({ id: x.id, name: x.name, role: x.role })), format: ctx.format };
  },
  validate: (o, ctx) => {
    const out: string[] = [];
    const claimIds = new Set(o.claims.map((c) => c.id));
    for (const d of dupes(o.lines.map((l) => l.id))) out.push(`Duplicate line id ${d}.`);
    for (const d of dupes(o.claims.map((c) => c.id))) out.push(`Duplicate claim id ${d}.`);
    for (const l of o.lines) {
      if (!/^L\d+$/.test(l.id)) out.push(`Line id ${l.id} must look like L1.`);
      if (l.speaker && !castIds(ctx).has(l.speaker)) out.push(`Line ${l.id}: speaker ${l.speaker} is not in the cast.`);
      if (!l.narration.trim()) out.push(`Line ${l.id} is empty.`);
      for (const c of l.claimIds) {
        if (!claimIds.has(c)) out.push(`Line ${l.id} uses unknown claim ${c}.`);
        else if (o.claims.find((x) => x.id === c)!.status === "UNVERIFIED") out.push(`Line ${l.id} uses UNVERIFIED claim ${c}; unverified claims never appear.`);
      }
    }
    for (const c of o.claims) if (c.status !== "UNVERIFIED" && !c.source.trim()) out.push(`Claim ${c.id} is ${c.status} but has no source.`);
    if (!o.lines.length) out.push("The script has no lines.");
    if (ctx.lockedLines) {
      const same = JSON.stringify(o.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection }))) === JSON.stringify(ctx.lockedLines);
      if (!same) out.push("lockedLines are the approved screenplay. Copy them exactly; do not rewrite them.");
    }
    if (!o.beats.length) out.push("There are no beats.");
    for (const d of dupes(o.beats.map((b) => b.id))) out.push(`Duplicate beat id ${d}.`);
    const lineIds = new Set(o.lines.map((l) => l.id));
    for (const b of o.beats) {
      if (!b.purpose.trim()) out.push(`Beat ${b.id} needs a purpose.`);
      if (!b.change.trim()) out.push(`Beat ${b.id} needs what changes.`);
      for (const l of b.lineIds) if (!lineIds.has(l)) out.push(`Beat ${b.id} names unknown line ${l}.`);
    }
    for (const l of o.lines) if (o.beats.filter((b) => b.lineIds.includes(l.id)).length !== 1) out.push(`Line ${l.id} must be in exactly one beat.`);
    return out;
  },
  maxOutputTokens: 10_000, effort: "medium", retries: 1,
};

const scenes: TaskDef<"scenes"> = {
  id: "scenes", version: "4", layer: "terra", knowledge: "scenes", deps: ["story"], rules: true,
  owns: ["storyScenes"],
  output: ScenesOut,
  instructions: "Task: the story scenes. A scene is one place and one time. It may hold several beats and several shots. Do not make one scene per beat. For each give an id (lower-case words joined by hyphens), title, purpose (what changes in that place), the location (one of the project's location ids, or null with the setting in words), time of day, lighting, environment, the cast present (cast ids only) with their wardrobe and starting position, the props present (the project's prop ids only), the blocking (where people and props are; at most 600 characters, no timings), and the script lines heard there (every line in exactly one scene, in order). Do not invent cast, locations or props. Do not rewrite the lines. Follow the owner's notes. Reply only with the JSON the schema describes.",
  input: (ctx, up) => ({ notes: ctx.brief.objective, beats: up.story?.beats, lines: up.story?.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration })), concept: up.concept ? { premise: up.concept.premise, ending: up.concept.ending } : null, cast: ctx.cast, locations: ctx.locations, props: ctx.props }),
  validate: (o, ctx, up) => {
    const out: string[] = [];
    for (const d of dupes(o.scenes.map((s) => s.id))) out.push(`Duplicate scene id ${d}.`);
    const locs = new Set(ctx.locations.map((l) => l.id));
    for (const s of o.scenes) {
      if (s.locationId && !locs.has(s.locationId)) out.push(`Scene ${s.id}: location ${s.locationId} is not one of the project's locations.`);
      if (!s.locationId && !s.setting.trim()) out.push(`Scene ${s.id}: no location and no setting.`);
      for (const c of s.cast) if (!castIds(ctx).has(c.actorId)) out.push(`Scene ${s.id}: ${c.actorId} is not in the cast.`);
      for (const p of s.props) if (!propIds(ctx).has(p)) out.push(`Scene ${s.id}: ${p} is not one of the project's props.`);
      out.push(...fits(`Scene ${s.id}`, StorySceneSchema, { ...s, order: 1, cast: s.cast.map((c) => ({ actorId: c.actorId, wardrobe: c.wardrobe, position: c.position })) }));
    }
    const lines = up.story?.lines.map((l) => l.id) ?? [];
    const covered = o.scenes.flatMap((s) => s.lineIds);
    for (const l of lines) if (covered.filter((x) => x === l).length !== 1) out.push(`Line ${l} must be in exactly one scene.`);
    for (const l of covered) if (!lines.includes(l)) out.push(`Unknown line ${l}.`);
    if (!o.scenes.length) out.push("There are no scenes.");
    return out;
  },
  maxOutputTokens: 8_000, effort: "medium", retries: 1,
};

const shots: TaskDef<"shots"> = {
  id: "shots", version: "6", layer: "terra", knowledge: "shots", deps: ["story", "scenes"], rules: true,
  owns: ["shots"],
  output: ShotsOut,
  instructions: "Task: the shot list. A beat may contain several shots, and a shot may carry several lines or none. Set beat to the beat id (B1), not a sentence. For each scene write its shots in order: id (s01-short-name), the scene id, role (one scene-master per scene at most: an extra wide establishing frame made first, only where several shots share the set; it is a reference left out of the edit, so it carries no lines. Its duration is not footage and is not limited by the cut length. Do not add or lengthen other shots to replace it), link to the shot before, beat id, technique (talking for a cast member speaking to camera, broll-i2v for movement, still-motion for a still with a camera move, graphic for a text card), duration in seconds (the editorial cut of a shot that is in the edit: at most format.maxCutS, except a talking shot, which covers its whole line; do not lengthen a shot or add a shot only to reach format.durationS; the shots in the edit must not run longer than format.durationS), clip length when the generated source clip should run longer than that cut, the lines and claims it carries, the character in frame (a cast id, or null when nobody is visible), the props in frame (project prop ids), camera size, angle and move, the image prompt (the first frame in one paragraph of positive wording; a people-free shot names only what that camera sees, with no offscreen actor and no path that is not in frame), the motion prompt (what visibly changes, the camera move, and a speaking or facial direction when someone speaks; no quoted dialogue, no LINE ids, no captions), on-screen text (an edit overlay, not part of the image), the start and end states, the performance (the emotional change, empty when nobody is in frame), and must keep / must not appear lists. Do not put edit notes, source intervals or audio instructions in the image or motion prompt. Several shots may share one beat id. Change size or angle at every new set-up. Do not rewrite the lines. Follow the owner's notes. Reply only with the JSON the schema describes.",
  input: (ctx, up) => ({ notes: ctx.brief.objective, beats: up.story?.beats, lines: up.story?.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, claimIds: l.claimIds })), scenes: up.scenes?.scenes, cast: ctx.cast, props: ctx.props, format: ctx.format }),
  validate: (o, ctx, up) => {
    const out: string[] = [];
    const sceneIds = new Set(up.scenes?.scenes.map((s) => s.id) ?? []);
    const lineIds = new Set(up.story?.lines.map((l) => l.id) ?? []);
    for (const d of dupes(o.shots.map((s) => s.id))) out.push(`Duplicate shot id ${d}.`);
    for (const s of o.shots) {
      if (!sceneIds.has(s.sceneId)) out.push(`Shot ${s.id}: unknown scene ${s.sceneId}.`);
      if (!(s.durationS > 0 && s.durationS <= 30)) out.push(`Shot ${s.id}: duration ${s.durationS}s must be between 0 and 30.`);
      if (s.role !== "scene-master" && s.technique !== "talking" && s.durationS > ctx.format.maxCutS + 1e-6) out.push(`Shot ${s.id}: the editorial cut is ${s.durationS}s and this format's longest cut is ${ctx.format.maxCutS}s. clipS is the source length and may be longer.`);
      if (s.clipS !== null && !(s.clipS >= s.durationS && s.clipS <= 30)) out.push(`Shot ${s.id}: clip length ${s.clipS}s must be at least the shot's duration and at most 30.`);
      for (const l of s.lineIds) if (!lineIds.has(l)) out.push(`Shot ${s.id}: unknown line ${l}.`);
      if (s.character && !castIds(ctx).has(s.character)) out.push(`Shot ${s.id}: ${s.character} is not in the cast.`);
      for (const p of s.props) if (!propIds(ctx).has(p)) out.push(`Shot ${s.id}: ${p} is not one of the project's props.`);
      if (s.technique === "talking" && (!s.character || !s.lineIds.length)) out.push(`Shot ${s.id}: a talking shot needs a character and lines.`);
      if ((s.technique === "talking" || s.technique === "broll-i2v") && !s.motionPrompt.trim()) out.push(`Shot ${s.id}: a ${s.technique} shot needs a motion prompt.`);
      if (s.technique !== "graphic" && !s.imagePrompt.trim()) out.push(`Shot ${s.id}: no image prompt.`);
      out.push(...fits(`Shot ${s.id} start`, ShotStateSchema, s.start), ...fits(`Shot ${s.id} end`, ShotStateSchema, s.end));
      if (s.performance.length > 400) out.push(`Shot ${s.id}: performance must be at most 400 characters.`);
    }
    const beatIds = up.story?.beats.map((b) => b.id) ?? [];
    if (beatIds.length) {
      const known = new Set(beatIds);
      for (const s of o.shots) if (!known.has(s.beat)) out.push(`Shot ${s.id}: beat must be a story beat id (${beatIds.join(", ")}). Several shots may share one.`);
      for (const id of beatIds) if (!o.shots.some((s) => s.beat === id)) out.push(`Beat ${id} is not on any shot.`);
    }
    for (const id of sceneIds) if (o.shots.filter((s) => s.sceneId === id && s.role === "scene-master").length > 1) out.push(`Scene ${id} has more than one scene master.`);
    for (const s of o.shots) if (s.role === "scene-master" && s.lineIds.length) out.push(`Shot ${s.id} is a scene master, which the edit leaves out: move its lines to a shot in the edit.`);
    const edited = o.shots.filter((s) => s.role !== "scene-master").reduce((t, s) => t + s.durationS, 0);
    const inEdit = o.shots.some((s) => s.role !== "scene-master");
    if (inEdit && edited > ctx.format.durationS + 0.5) out.push(`The shots in the edit (scene masters are left out) run ${edited}s, which is longer than the format ${ctx.format.durationS}s.`);
    return out;
  },
  maxOutputTokens: 16_000, effort: "medium", retries: 1,
};

const review: TaskDef<"review"> = {
  id: "review", version: "4", layer: "luna", knowledge: "qc", deps: ["concept", "story", "scenes", "shots"], rules: true,
  owns: [],
  output: ReviewOut,
  instructions: "Task: review the plan as a fact-checker, editor and cinematographer before anything is generated. Score it (facts 0-25, hook 0-15, story 0-15, pacing 0-15, visual producibility 0-15, narration 0-10, brand and profile fit 0-5). Put every problem the owner should see in criticalFailures, including when the scores are high. The scores do not clear a finding. Give concrete fixes, each naming the one task that should be re-run (concept, story, scenes or shots). This is advice for the owner; it approves nothing and it does not require a rewrite of an intentional choice. The plan is structured data, not a Director paste: do not apply paste-format rules. The cut limit is format.maxCutS. The cast ids are the project's approved actors. A shot's onScreenText is an overlay, not text in the image. production is the saved project; if it differs from the plan, say so in criticalFailures. Reply only with the JSON the schema describes.",
  input: (ctx, up) => ({ concept: up.concept, story: up.story, scenes: up.scenes, shots: up.shots, format: ctx.format, cast: ctx.cast.map((c) => ({ id: c.id, name: c.name, role: c.role })), production: ctx.production }),
  validate: (o) => {
    const max = { facts: 25, hook: 15, story: 15, pacing: 15, visual: 15, narration: 10, brand: 5 } as const;
    return (Object.keys(max) as Array<keyof typeof max>).filter((k) => o.scores[k] < 0 || o.scores[k] > max[k]).map((k) => `Score ${k} must be 0-${max[k]}.`);
  },
  maxOutputTokens: 6_000, effort: "low", retries: 1,
};

export const TASKS: { [K in TaskId]: TaskDef<K> } = { concept, story, scenes, shots, review };

/** Task ids in dependency order (every task after the tasks it depends on). */
export function taskOrder(): TaskId[] {
  const out: TaskId[] = [];
  const visit = (id: TaskId) => { if (out.includes(id)) return; for (const d of TASKS[id].deps) visit(d); out.push(id); };
  for (const id of TASK_IDS) visit(id);
  return out;
}

/** Every task that depends on `id`, directly or not. */
export function dependentsOf(id: TaskId): TaskId[] {
  return taskOrder().filter((t) => t !== id && reaches(t, id));
}
function reaches(from: TaskId, to: TaskId): boolean {
  return TASKS[from].deps.some((d) => d === to || reaches(d, to));
}

/** The strict JSON Schema of a task's output, as the Responses API takes it. */
export function outputJsonSchema(id: TaskId): Record<string, unknown> {
  const { $schema: _s, ...schema } = z.toJSONSchema(TASKS[id].output) as Record<string, unknown>;
  return withoutSafeIntBounds(schema) as Record<string, unknown>;
}

/** zod adds +-2^53 bounds to every integer; they say nothing, so they are left out of the schema sent. */
function withoutSafeIntBounds(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(withoutSafeIntBounds);
  if (!v || typeof v !== "object") return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    if ((k === "minimum" || k === "maximum") && Math.abs(Number(x)) === Number.MAX_SAFE_INTEGER) continue;
    out[k] = withoutSafeIntBounds(x);
  }
  return out;
}
