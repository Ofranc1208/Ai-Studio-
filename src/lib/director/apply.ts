/**
 * Apply a parsed Director paste to a project.json: brief, hook options,
 * claims (with sources), script lines and shots with their per-shot spec.
 * No LLM, no generation. Shots keep their media (candidates, takes, start
 * image, audio, approvals); Director values become the shot's baseline and
 * owner edits survive a re-import (see projects/baseline.ts).
 * A locked brief keeps the approved topic, audience, takeaway, objective, and owner-approved claims.
 * A paste status of VERIFIED is stored as verified false and provenance proposed. It is not owner approval.
 */
import { StudioError } from "@/lib/comfy/errors";
import { directorFieldsOf, mergeDirector } from "@/lib/projects/baseline";
import { planIssues } from "@/lib/production/plan-edit";
import { lockPlanIssues } from "@/lib/projects/continuity";
import { emptyState } from "@/lib/production/contract";
import { ProjectInputSchema, ShotSchema, type DirectorField, type Project, type ProjectInput, type Shot } from "@/lib/projects/schema";
import { paceProject } from "@/lib/projects/pacing";
import { projectIssues } from "@/lib/projects/shots";
import { requireApprovedBrief } from "@/lib/projects/research-files/persist";
import { createProject, projectExists, readProject, writeProject } from "@/lib/projects/store";
import { effectiveApproval, pendingApproval } from "@/lib/quality/approval";
import { scriptPins } from "@/lib/projects/script-review";
import { refuseCoveredCut } from "@/lib/platforms/youtube-shorts/production-manager/guard";
import { parseDirector, type DirectorDoc, type ParsedShot, type ParsedShotContract } from "./parse";

export type DirectorSummary = {
  projectId: string;
  created: boolean;
  shots: { added: string[]; updated: string[]; keptNotInPaste: string[]; editsKept: Record<string, DirectorField[]> };
  lines: number;
  claims: number;
  hookOptions: number;
  cuts: number | null;
  /** Story scenes the paste set (null = the paste has no STORY SCENE blocks; the project's stay). */
  storyScenes: number | null;
  scriptApprovalReset: boolean;
  /** The project's screenplay was already approved, so a different line list was not written. */
  screenplayKept: boolean;
};
export type DirectorResult = { ok: boolean; dryRun: boolean; doc: DirectorDoc; summary: DirectorSummary | null; project: Project | null; projectWarnings: string[] };

const DEFAULT_FORMAT = { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: 3 };

/** The Director's values for one shot, in schema shape. */
function shotPlan(s: ParsedShot): Pick<Shot, DirectorField> {
  return {
    beat: s.beat,
    durationS: s.durationS ?? 1,
    technique: s.technique ?? "graphic",
    onScreenText: s.onScreenText,
    camera: s.camera,
    imagePrompt: s.imagePrompt,
    motionPrompt: s.motionPrompt,
    negativePrompt: s.negativePrompt,
    notes: s.notes,
    lineIds: s.lineIds,
    claimIds: s.claimIds,
  };
}

/** Text-to-image recipes render at the project frame (rounded up to /16): 1080x1920 -> 1088x1920. */
type Frame = { width: number; height: number };
const T2I_RECIPES = new Set(["z-image-turbo-portrait"]);
const up16 = (n: number) => Math.ceil(n / 16) * 16;

function recipeInputs(s: ParsedShot, frame?: Frame): Record<string, unknown> {
  const size = s.recipeId && T2I_RECIPES.has(s.recipeId) && frame ? { width: up16(frame.width), height: up16(frame.height) } : {};
  return { ...size, ...(s.referenceFile ? { image: { $file: s.referenceFile } } : {}), ...(s.seed !== null ? { seed: s.seed } : {}) };
}

/** Contract fields in shot shape: only the keys the paste names (a START STATE replaces the whole start state). */
function contractFields(c: ParsedShotContract, cur?: Shot): Partial<Shot> {
  const out: Partial<Shot> = {};
  if (c.sceneId !== undefined) out.sceneId = c.sceneId;
  if (c.link !== undefined) out.link = c.link;
  if (c.performance !== undefined) out.performance = c.performance;
  if (c.clipS !== undefined) out.clipS = c.clipS;
  if (c.start || c.end) out.state = { start: c.start ?? cur?.state.start ?? emptyState(), end: c.end ?? cur?.state.end ?? emptyState() };
  return out;
}

function newShot(s: ParsedShot, at: string, frame: Frame): Shot {
  const plan = shotPlan(s);
  return ShotSchema.parse({
    id: s.id,
    order: s.order,
    ...plan,
    refs: s.refs,
    startImage: s.startImage ? { ...s.startImage, sha256: null, version: null, note: "from Director paste" } : null,
    recipe: s.recipeId ? { id: s.recipeId, inputs: recipeInputs(s, frame) } : null,
    motionRecipeId: s.motionRecipeId,
    continuity: { mustKeep: s.mustKeep, mustNotAppear: s.mustNotAppear },
    lock: s.lock,
    ...contractFields(s.contract),
    director: { at, fields: directorFieldsOf(plan) },
  });
}

/** Existing shot: merge plan fields (edits kept); refs/recipe/start image/locks only when the paste names them. */
function updatedShot(cur: Shot, s: ParsedShot, at: string, frame: Frame): { shot: Shot; kept: DirectorField[] } {
  const { shot, kept } = mergeDirector(cur, directorFieldsOf(shotPlan(s)), at);
  return {
    kept,
    shot: {
      ...shot,
      order: s.order,
      refs: { characterId: s.refs.characterId ?? cur.refs.characterId, voiceId: s.refs.voiceId ?? cur.refs.voiceId, masterIds: s.refs.masterIds.length ? s.refs.masterIds : cur.refs.masterIds, with: cur.refs.with },
      startImage: s.startImage ? { ...s.startImage, sha256: null, version: null, note: "from Director paste" } : cur.startImage,
      recipe: s.recipeId ? { id: s.recipeId, inputs: { ...(cur.recipe?.id === s.recipeId ? cur.recipe.inputs : {}), ...recipeInputs(s, frame) } } : cur.recipe,
      motionRecipeId: s.motionRecipeId ?? cur.motionRecipeId,
      continuity: { ...cur.continuity, mustKeep: s.mustKeep.length ? s.mustKeep : cur.continuity.mustKeep, mustNotAppear: s.mustNotAppear.length ? s.mustNotAppear : cur.continuity.mustNotAppear },
      // lock fields the paste names replace the shot's; the rest (owner edits in the lock form) stay
      lock: { ...cur.lock, ...s.lock },
      ...contractFields(s.contract, cur),
    },
  };
}

/** Pure: the project plan after applying the paste. `current` null = a new project. */
export function planFromDirector(current: Project | null, doc: DirectorDoc, at: string): { input: ProjectInput; summary: DirectorSummary } {
  const d = doc.project;
  const id = current?.id ?? d.id;
  if (!id) throw new StudioError("validation", "PROJECT needs an ID for a new project.");
  const brief = current?.brief ?? ProjectInputSchema.shape.brief.parse(undefined);
  const pastedClaims = doc.claims.map((c) => ({
    id: c.id,
    text: c.text,
    source: c.source,
    verified: false,
    provenance: "proposed" as const,
    note: `model-status:${c.status}`,
  }));
  const briefLocked = Boolean(current?.briefLocked);
  const ownerClaims = brief.claims.filter((c) => c.provenance === "owner");
  const claims = !doc.claims.length
    ? brief.claims
    : briefLocked
      ? [...ownerClaims, ...pastedClaims.filter((c) => !ownerClaims.some((k) => k.id === c.id))]
      : pastedClaims;
  const lines = doc.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection }));
  const shortsOwned = Boolean(current?.script.source === "youtube-shorts" && current.script.lines.some((l) => l.narration.trim()));
  const scriptLocked = shortsOwned || Boolean(current && current.script.lines.some((l) => l.narration.trim()) && effectiveApproval(current.script.approval, scriptPins(current)).status === "approved");
  const comparable = (rows: Array<{ id: string; speaker: string | null; narration: string; voiceDirection: string }>) => JSON.stringify(rows.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection })));
  const incomingDiffers = doc.lines.length > 0 && comparable(lines) !== comparable(current?.script.lines ?? []);
  const screenplayKept = scriptLocked && (incomingDiffers || shortsOwned);
  if (screenplayKept) doc.warnings.push(shortsOwned ? "YouTube Shorts story kept. The plan did not change the spoken lines, beats, or shots." : "Approved screenplay kept. The plan did not change the spoken lines.");
  const script = screenplayKept
    ? current!.script
    : doc.lines.length ? { lines, approval: incomingDiffers ? pendingApproval() : current!.script.approval, source: "" as const, parentBriefRevision: "", mock: false } : current?.script ?? { lines: [], approval: pendingApproval(), source: "" as const, parentBriefRevision: "", mock: false };
  const scriptChanged = !screenplayKept && incomingDiffers;

  const frame: Frame = { width: d.width ?? current?.format.width ?? DEFAULT_FORMAT.width, height: d.height ?? current?.format.height ?? DEFAULT_FORMAT.height };
  const existing = new Map((current?.shots ?? []).map((s) => [s.id, s]));
  const pasted = new Set(doc.shots.map((s) => s.id));
  const summary: DirectorSummary = { projectId: id, created: !current, shots: { added: [], updated: [], keptNotInPaste: [], editsKept: {} }, lines: script.lines.length, claims: claims.length, hookOptions: doc.hookOptions.length, cuts: doc.cuts?.length ?? null, storyScenes: null, scriptApprovalReset: Boolean(current) && scriptChanged, screenplayKept };
  const shots: Shot[] = [...doc.shots].sort((a, b) => a.order - b.order).map((s) => {
    const cur = existing.get(s.id);
    if (!cur) { summary.shots.added.push(s.id); return newShot(s, at, frame); }
    const u = updatedShot(cur, s, at, frame);
    summary.shots.updated.push(s.id);
    if (u.kept.length) summary.shots.editsKept[s.id] = u.kept;
    return u.shot;
  });
  // Shots the paste does not mention keep all their media and move to the end (nothing is deleted).
  let next = Math.max(0, ...shots.map((s) => s.order));
  for (const s of current?.shots ?? []) {
    if (pasted.has(s.id)) continue;
    summary.shots.keptNotInPaste.push(s.id);
    shots.push({ ...s, order: ++next });
  }
  const storyScenes = doc.storyScenes.length ? pastedScenes(doc, current) : current?.storyScenes ?? [];
  // a scene's MASTER shot takes the scene-master role (it establishes the set and is left out of the default edit)
  const masters = new Set(storyScenes.map((x) => x.masterShotId).filter(Boolean));
  const sceneIds = new Set(storyScenes.map((s) => s.id));
  for (const [k, s] of shots.entries()) {
    let next = s;
    if (masters.has(s.id) && s.role !== "scene-master") next = { ...next, role: "scene-master" };
    // A shot the new plan does not mention, whose scene is gone, is unassigned. A shot the paste itself names still has to name a scene in that paste.
    if (next.sceneId && !sceneIds.has(next.sceneId) && !pasted.has(next.id)) next = { ...next, sceneId: null };
    if (next !== s) shots[k] = next;
  }
  summary.storyScenes = doc.storyScenes.length || null;

  const input: ProjectInput = {
    id,
    displayName: d.displayName ?? current?.displayName ?? id,
    brandId: d.brandId ?? current?.brandId ?? null,
    objective: briefLocked && current ? current.objective : d.objective ?? current?.objective ?? "",
    topicDecision: current?.topicDecision,
    briefLocked: current?.briefLocked,
    format: {
      ...(current?.format ?? DEFAULT_FORMAT),
      ...(d.durationS ? { durationS: d.durationS } : {}),
      ...(d.width ? { width: d.width, height: d.height! } : {}),
      ...(d.fps ? { fps: d.fps } : {}),
      ...(d.maxCutS ? { maxCutS: d.maxCutS } : {}),
    },
    style: current?.style ?? {},
    brief: {
      ...brief,
      ...Object.fromEntries((["topic", "audience", "hook", "takeaway", "cta", "disclaimer"] as const).filter((k) => d[k] && !(briefLocked && (k === "topic" || k === "audience" || k === "takeaway"))).map((k) => [k, d[k]])),
      hook: resolveHook(d.hook, doc.hookOptions) ?? brief.hook,
      hookOptions: doc.hookOptions.length ? doc.hookOptions : brief.hookOptions,
      claims,
    },
    script,
    masters: current?.masters ?? [],
    // the paste does not carry the cast, locations or continuity bible: a re-import keeps the project's
    cast: current?.cast ?? [],
    locations: current?.locations ?? [],
    storyScenes,
    beats: shortsOwned ? current!.beats : doc.beats.length ? doc.beats : current?.beats ?? [],
    continuity: current?.continuity ?? ProjectInputSchema.shape.continuity.parse(undefined),
    shots: shortsOwned ? current!.shots : shots,
    edit: shortsOwned ? current!.edit : { ...(current?.edit ?? ProjectInputSchema.shape.edit.parse(undefined)), ...(doc.cuts ? { cuts: doc.cuts } : {}) },
  };
  return { input, summary };
}

/**
 * The paste's scenes replace the project's. A cast entry keeps its wardrobe photo when the
 * clothing text is unchanged or omitted. New clothing text drops the photo.
 */
function pastedScenes(doc: DirectorDoc, current: Project | null): Project["storyScenes"] {
  const before = new Map((current?.storyScenes ?? []).map((x) => [x.id, x]));
  return doc.storyScenes.map((sc) => ({
    ...sc,
    cast: sc.cast.map((c) => {
      const old = before.get(sc.id)?.cast.find((x) => x.actorId === c.actorId);
      // Same clothes, or a paste that names none: keep the photo. New clothing text drops it, because the photo may no longer match.
      const sameClothes = Boolean(old) && (!c.wardrobe || c.wardrobe === old!.wardrobe);
      return sameClothes ? { ...c, wardrobeId: old!.wardrobeId, wardrobe: c.wardrobe || old!.wardrobe, appearance: old!.appearance } : { ...c, appearance: old?.appearance ?? "" };
    }),
  }));
}

/** HOOK: 2 picks option 2; any other text is the hook itself. */
function resolveHook(hook: string | undefined, options: string[]): string | undefined {
  if (!hook) return options[0];
  const n = Number(hook);
  return Number.isInteger(n) && options[n - 1] ? options[n - 1] : hook;
}

/**
 * Parse and (unless dryRun) write. projectId null = create the project named
 * by PROJECT ID (never overwrites an existing one).
 */
export async function importDirector(projectId: string | null, text: string, opts: { dryRun?: boolean; at?: string } = {}): Promise<DirectorResult> {
  if (projectId) await requireApprovedBrief(projectId);
  return importDirectorDoc(projectId, parseDirector(text), opts);
}

/**
 * Apply a Director document, from a paste or assembled from structured task outputs
 * (lib/intelligence). One path: the same merge, project checks, scene checks and lock warnings.
 */
export async function importDirectorDoc(projectId: string | null, doc: DirectorDoc, opts: { dryRun?: boolean; at?: string; event?: string } = {}): Promise<DirectorResult> {
  const at = opts.at ?? new Date().toISOString();
  const fail = (msg?: string): DirectorResult => { if (msg) doc.errors.push(msg); return { ok: false, dryRun: Boolean(opts.dryRun), doc, summary: null, project: null, projectWarnings: [] }; };
  if (doc.errors.length) return fail();
  let current: Project | null = null;
  if (projectId) current = await readProject(projectId);
  else if (!doc.project.id) return fail("PROJECT ID is required to create a project.");
  else if (await projectExists(doc.project.id)) return fail(`Project "${doc.project.id}" already exists; open it and paste into its Story tab to update it.`);
  let built: ReturnType<typeof planFromDirector>;
  try {
    built = planFromDirector(current, doc, at);
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
  const parsed = ProjectInputSchema.safeParse(built.input);
  if (!parsed.success) return fail(`Plan does not fit project.json: ${parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
  const preview: Project = current
    ? { ...current, ...parsed.data, history: [...current.history, { at, event: opts.event ?? "director_import" }], updatedAt: at }
    : { ...parsed.data, schema: "studio.project.v1", renders: [], history: [{ at, event: "created from Director paste" }], createdAt: at, updatedAt: at };
  const issues = projectIssues(preview);
  if (issues.errors.length) return fail(`Project check: ${issues.errors.join("; ")}`);
  const scenes = planIssues(preview);
  if (scenes.length) return fail(`Scene plan: ${scenes.join(" ")}`);
  // Director instructions that contradict a shot's locks are shown now, not discovered at Regenerate (where they block).
  for (const s of preview.shots) for (const x of lockPlanIssues(preview, s)) issues.warnings.push(`shot ${s.id}: ${x}`);
  const paced = paceProject(preview);
  const ready = paced.changed.length
    ? { ...paced.project, history: [...preview.history, { at, event: "paced", detail: paced.changed.join("; ") }], updatedAt: at }
    : preview;
  if (opts.dryRun) return { ok: true, dryRun: true, doc, summary: built.summary, project: ready, projectWarnings: issues.warnings };
  if (current) {
    try {
      for (const shot of doc.shots) if (shot.startImage) await refuseCoveredCut(current.id, shot.id);
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  }
  if (!current) {
    const created = await createProject(parsed.data, at);
    if (!paced.changed.length) return { ok: true, dryRun: false, doc, summary: built.summary, project: created, projectWarnings: issues.warnings };
    const project = await writeProject({ ...created, shots: ready.shots, edit: ready.edit, history: [...created.history, { at, event: "paced", detail: paced.changed.join("; ") }], updatedAt: at });
    return { ok: true, dryRun: false, doc, summary: built.summary, project, projectWarnings: issues.warnings };
  }
  const saved = await writeProject(ready);
  return { ok: true, dryRun: false, doc, summary: built.summary, project: saved, projectWarnings: issues.warnings };
}
