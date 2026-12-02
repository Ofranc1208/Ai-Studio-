/**
 * Promote an experimental scene still to production. Requires verified source
 * metadata, a cleared model license, the image unchanged, made against the
 * actor's current approved master, and the ordinary owner review (evidence and
 * every check passed). Missing information keeps the scene experimental.
 */
import { access } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { ACTOR_PORTRAIT_PIN, actorReferenceCheck } from "@/lib/actors/approval";
import type { GateCheck } from "@/lib/quality/approval";
import { enforcePromotion, licenseRecords, modelLicenseCheck, presentCheck } from "@/lib/quality/promotion";
import { loadSceneContext, reviewScene, scenePins, type SceneContext, type SceneReviewInput } from "./approval";
import type { Scene } from "./schema";
import { readScene, sceneFile, writeScene } from "./store";

/** Every promotion check for a scene, without side effects. */
export async function scenePromotionChecks(ctx: SceneContext): Promise<GateCheck[]> {
  const { scene, actor } = ctx;
  const g = scene.generation;
  const workflowOk = g.workflowFile ? await access(sceneFile(scene.id, g.workflowFile)).then(() => true, () => false) : false;
  const checks: GateCheck[] = [
    { label: "experimental scene", ok: scene.experimental, reason: "scene is not experimental; use the normal review" },
    presentCheck("model id", g.modelId),
    presentCheck("seed", g.seed),
    presentCheck("recipe or stored workflow", g.recipeId ?? g.workflowFile),
    g.workflowFile ? { label: "stored workflow file", ok: workflowOk, reason: "file missing" } : { label: "stored workflow file", ok: true },
    presentCheck("image hash", scene.image.sha256),
    modelLicenseCheck(g.modelId),
    ctx.imageSha === scene.image.sha256 ? { label: "image unchanged", ok: true } : { label: "image unchanged", ok: false, reason: "image changed or missing since registration" },
  ];
  if (actor) {
    checks.push(presentCheck("master portrait hash used", scene.actorRef?.sha256));
    checks.push(actorReferenceCheck(actor, ctx.actorPins));
    checks.push(
      scene.actorRef?.sha256 === ctx.actorPins[ACTOR_PORTRAIT_PIN]
        ? { label: "made against current master", ok: true }
        : { label: "made against current master", ok: false, reason: "master portrait changed since this still was made" },
    );
  }
  return checks;
}

export async function promoteScene(id: string, input: Omit<SceneReviewInput, "decision">, at = new Date().toISOString()): Promise<Scene> {
  if (!input.by.trim()) throw new StudioError("validation", "Reviewer name is required.");
  const ctx = await loadSceneContext(await readScene(id));
  enforcePromotion(`scene ${id}`, await scenePromotionChecks(ctx));
  // Ordinary owner review on the de-flagged record: evidence, all checks, actor rules.
  const reviewed = reviewScene({ ...ctx, scene: { ...ctx.scene, experimental: false } }, { ...input, decision: "approve" }, at);
  const g = ctx.scene.generation;
  return writeScene({
    ...reviewed,
    promotion: {
      at,
      by: input.by,
      notes: input.notes,
      source: { modelId: g.modelId, recipeId: g.recipeId, recipeVersion: g.recipeVersion, workflowFile: g.workflowFile, seed: g.seed, identityMethod: g.identityMethod, actorRef: ctx.scene.actorRef },
      licenses: licenseRecords([g.modelId]),
      dependencies: scenePins(ctx),
      technical: `image ${ctx.scene.image.width}x${ctx.scene.image.height} sha ${ctx.imageSha}`,
    },
    history: [...reviewed.history, { at, event: "promoted", detail: "experimental -> production" }],
  });
}
