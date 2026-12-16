/**
 * Turn fresh Mode B outputs into one Director document and apply it through the paste path.
 * Must not: call a model or invent a second document format.
 */
import { StudioError } from "@/lib/comfy/errors";
import { importDirectorDoc, type DirectorResult } from "@/lib/director/apply";
import { validateDirectorDoc, type DirectorDoc, type ParsedShot, type ParsedStoryScene } from "@/lib/director/parse";
import { emptyState } from "@/lib/production/contract";
import { requireApprovedBrief } from "@/lib/projects/research-files/persist";
import type { Outputs, TaskId } from "../tasks";
import { withRunLock } from "./lock";
import { taskStates } from "./state";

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
  return withRunLock(projectId, () => applyPlanBody(projectId, opts));
}

async function applyPlanBody(projectId: string, opts: { dryRun: boolean; at?: string }): Promise<DirectorResult> {
  await requireApprovedBrief(projectId);
  const states = await taskStates(projectId);
  const need: TaskId[] = ["concept", "story", "scenes", "shots"];
  const notFresh = need.filter((id) => states.find((s) => s.id === id)!.state !== "fresh");
  if (notFresh.length) throw new StudioError("validation", `Run ${notFresh.join(", ")} first: the plan is built from fresh outputs only.`);
  const out = Object.fromEntries(need.map((id) => [id, states.find((s) => s.id === id)!.run!.output])) as Pick<Outputs, "concept" | "story" | "scenes" | "shots">;
  return importDirectorDoc(projectId, assemblePlan(out), { dryRun: opts.dryRun, at: opts.at, event: "intelligence_applied" });
}
