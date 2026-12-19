/** Scene-image gate: an approved, unchanged still made against the current approved master reference. */
import { StudioError } from "@/lib/comfy/errors";
import { ACTOR_PORTRAIT_PIN, actorReferenceCheck, actorReferencePins } from "@/lib/actors/approval";
import type { Actor } from "@/lib/actors/schema";
import { readActor } from "@/lib/actors/store";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { applyOwnerChecks, approvalCheck, assertNotExperimental, decide, openChecks, type GateCheck, type Pins } from "@/lib/quality/approval";
import { ACTOR_ONLY_SCENE_CHECKS, SCENE_CHECK_IDS, type Scene, type SceneCheckId } from "./schema";
import { sceneFile } from "./store";

export const SCENE_IMAGE_PIN = "scene.image";

export type SceneContext = { scene: Scene; imageSha: string; actor: Actor | null; actorPins: Pins };

function missingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ENOENT";
}

export async function loadSceneContext(scene: Scene): Promise<SceneContext> {
  const imageSha = await sha256FileOrMissing(sceneFile(scene.id, scene.image.file));
  let actor: Actor | null = null;
  if (scene.actorId) {
    try {
      actor = await readActor(scene.actorId);
    } catch (error) {
      if (!missingFile(error)) throw error;
    }
  }
  return { scene, imageSha, actor, actorPins: actor ? await actorReferencePins(actor) : {} };
}

/** Current pins of a scene: its image plus (talking scenes) the master portrait. */
export function scenePins(ctx: SceneContext): Pins {
  return { [SCENE_IMAGE_PIN]: ctx.imageSha, ...ctx.actorPins };
}

export function requiredSceneChecks(scene: Scene): SceneCheckId[] {
  return scene.actorId ? [...SCENE_CHECK_IDS] : SCENE_CHECK_IDS.filter((id) => !ACTOR_ONLY_SCENE_CHECKS.includes(id));
}

/** Pure gate checks for using a scene downstream (optionally without the actor check, when the caller makes it). */
export function sceneChecks(ctx: SceneContext, opts: { includeActor?: boolean } = {}): GateCheck[] {
  const { scene, actor } = ctx;
  const label = `scene ${scene.id} v${scene.version}`;
  if (scene.experimental) return [{ label, ok: false, reason: "experimental scene" }];
  const checks = [approvalCheck(label, scene.approval, scenePins(ctx))];
  if (opts.includeActor !== false) {
    if (scene.actorId && !actor) checks.push({ label: `actor ${scene.actorId}`, ok: false, reason: "actor record is missing" });
    else if (actor) checks.push(actorReferenceCheck(actor, ctx.actorPins));
  }
  return checks;
}

export type SceneReviewInput = {
  decision: "approve" | "reject";
  by: string;
  notes?: string;
  checks?: Partial<Record<SceneCheckId, "pass" | "fail" | "not_measured">>;
};

/**
 * Owner review of one scene version. Approval requires: not experimental, the
 * image unchanged since registration, comparison evidence attached, every
 * required owner check passed, and (talking scenes) the scene made against the
 * actor's current approved master portrait.
 */
export function reviewScene(ctx: SceneContext, input: SceneReviewInput, at = new Date().toISOString()): Scene {
  const { scene, actor } = ctx;
  const checks = applyOwnerChecks(scene.qc.checks, input.checks, SCENE_CHECK_IDS);
  if (input.decision === "approve") {
    assertNotExperimental(scene.experimental, `scene ${scene.id}`);
    if (ctx.imageSha !== scene.image.sha256) throw new StudioError("validation", `Cannot approve: scene ${scene.id} image changed or is missing since it was registered.`);
    if (scene.qc.evidence.length === 0) throw new StudioError("validation", "Cannot approve: attach the full-resolution master-vs-still comparison first.");
    const open = openChecks(checks, requiredSceneChecks(scene));
    if (open.length) throw new StudioError("validation", `Cannot approve: checks not passed: ${open.join(", ")}.`);
    if (scene.actorId && !actor) throw new StudioError("validation", `Cannot approve: actor ${scene.actorId} was not found.`);
    if (actor) {
      const ref = actorReferenceCheck(actor, ctx.actorPins);
      if (!ref.ok) throw new StudioError("validation", `Cannot approve: ${ref.label} is not approved (${ref.reason}).`);
      if (scene.actorRef?.sha256 !== ctx.actorPins[ACTOR_PORTRAIT_PIN]) {
        throw new StudioError("validation", "Cannot approve: this still was made against a different master portrait. Regenerate it from the current master.");
      }
    }
  }
  const approval = decide({ decision: input.decision, by: input.by, notes: input.notes, pins: scenePins(ctx), at });
  return {
    ...scene,
    qc: { ...scene.qc, checks },
    approval,
    updatedAt: at,
    history: [...scene.history, { at, event: input.decision === "approve" ? "approved" : "rejected", detail: input.notes }],
  };
}
