import { NextResponse } from "next/server";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { errorResponse } from "@/lib/http/responses";
import { assertUnderCeiling, textReserveUsd } from "@/lib/cost/reserve";
import { chatFor, directorLlm, JOB_LIMITS, SHORTS_BRIEF_MAX_USD, SHORTS_BRIEF_MODEL } from "@/lib/director/llm";
import { readActor, writeActor } from "@/lib/actors/store";
import { reviewActorReference } from "@/lib/actors/approval";
import { replaceLibraryAsset, reviewLocationPlate, reviewOutfit, reviewProp } from "@/lib/library/asset-review";
import { regenerateRejectedMaster, replacePropReference, replaceWardrobeBoard } from "@/lib/library/continue";
import { readProject } from "@/lib/projects/store";
import { currentHandoffRevision, readShortsScreen } from "@/lib/platforms/youtube-shorts/screen";
import { refreshShortsBrief } from "@/lib/platforms/youtube-shorts/head-of-story/freshness";
import { reviewShortsStory, saveShortsStory, spokenStoryReady } from "@/lib/platforms/youtube-shorts/head-of-story/story";
import { writeSpokenStory } from "@/lib/platforms/youtube-shorts/head-of-story/speak";
import { parseMotionProposal } from "@/lib/platforms/youtube-shorts/motion-director/contract";
import { applyMotionPlan, writeMotionPlan } from "@/lib/platforms/youtube-shorts/motion-director/plan";
import { clearResource } from "@/lib/platforms/youtube-shorts/production-manager/assign";
import { handToMotion } from "@/lib/platforms/youtube-shorts/production-manager/handoff";
import { acceptResource, offerRequirement } from "@/lib/platforms/youtube-shorts/production-manager/resources";
import { createReference } from "@/lib/platforms/youtube-shorts/production-manager/create-reference";
import { savePictureGraph } from "@/lib/platforms/youtube-shorts/production-manager/inspect-graph";
import { applyPrepToShots, confirmLabel, overrideRole, preparationRequest, prepareProduction, readPrep } from "@/lib/platforms/youtube-shorts/production-manager/prep";
import { PREP_INSTRUCTIONS, SHORTS_PRODUCTION_ACCEPTED } from "@/lib/platforms/youtube-shorts/production-manager/prep-instructions";
import { adoptRecoveredStill, generatePicture, reviewPicture } from "@/lib/platforms/youtube-shorts/production-manager/stills";
import { openInComfy } from "@/lib/provenance/open-comfy";
import { describeGeneration } from "@/lib/provenance/resolve";
import { parseVisualProposal } from "@/lib/platforms/youtube-shorts/visual-director/contract";
import { rebuildOutline } from "@/lib/platforms/youtube-shorts/visual-director/outline";
import { applyVisualPlan, readVisualRecord, writeVisualPlan } from "@/lib/platforms/youtube-shorts/visual-director/plan";

export const dynamic = "force-dynamic";

const SaveBody = z.object({
  action: z.literal("save"),
  lines: z.array(z.object({ id: z.string().min(1), narration: z.string(), authorizationIds: z.array(z.string()).optional() })).min(1),
  beats: z.array(z.object({
    id: z.string().min(1),
    purpose: z.string(),
    question: z.string().optional(),
    reveal: z.string().optional(),
    withhold: z.string().optional(),
    lineIds: z.array(z.string()),
  })),
});

const ReviewBody = z.object({
  action: z.literal("review"),
  decision: z.enum(["approve", "reject"]),
  by: z.string().min(1).default("Owner"),
});

const AssignBody = z.object({
  action: z.literal("assign"),
  shotIds: z.array(z.string().min(1)).min(1),
  clear: z.enum(["person", "place", "wardrobe", "object"]),
});

const SimpleBody = z.object({ action: z.literal("outline") });

async function screen(id: string) {
  return NextResponse.json(await readShortsScreen(id));
}

/** Read the spoken story, beats, shots, and cuts. This does not call a model. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return screen((await context.params).id);
  } catch (error) {
    return errorResponse(error);
  }
}

/** Owner edits or an outline rebuild. No model call and no GPU job. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const body = await request.json() as { action?: string };
    const later = body.action === "outline" || body.action === "visual" || body.action === "motion" || body.action === "apply-plan" || body.action === "offer" || body.action === "accept" || body.action === "assign" || body.action === "generate-picture" || body.action === "review-picture" || body.action === "hand-motion" || body.action === "prepare" || body.action === "override" || body.action === "create-reference" || body.action === "review-asset" || body.action === "replace-asset" || body.action === "confirm-label" || body.action === "inspect-picture" || body.action === "adopt-picture";
    if (later) {
      const blocked = spokenStoryReady(await readProject(id), await refreshShortsBrief(id));
      if (blocked) throw new StudioError("validation", blocked);
    }
    if (body.action === "outline") {
      SimpleBody.parse(body);
      await rebuildOutline(id);
      return screen(id);
    }
    if (body.action === "save") {
      await saveShortsStory(id, SaveBody.parse(body));
      return screen(id);
    }
    if (body.action === "review") {
      const review = ReviewBody.parse(body);
      await reviewShortsStory(id, review.decision, review.by);
      return screen(id);
    }
    if (body.action === "speak") {
      await writeSpokenStory(id);
      return screen(id);
    }
    if (body.action === "visual") {
      await writeVisualPlan(id);
      return screen(id);
    }
    if (body.action === "motion") return NextResponse.json(await writeMotionPlan(id));
    if (body.action === "apply-plan") {
      const parsed = z.object({
        action: z.literal("apply-plan"),
        kind: z.enum(["visual", "motion"]),
        proposal: z.unknown(),
        decision: z.enum(["approve", "reject"]).default("approve"),
        by: z.string().min(1).default("Owner"),
      }).parse(body);
      if (parsed.kind === "visual") await applyVisualPlan(id, parseVisualProposal(JSON.stringify(parsed.proposal)), { decision: parsed.decision, by: parsed.by });
      else await applyMotionPlan(id, parseMotionProposal(JSON.stringify(parsed.proposal)));
      return screen(id);
    }
    if (body.action === "offer") {
      const parsed = z.object({ action: z.literal("offer"), query: z.string().default(""), kind: z.enum(["actor", "location", "wardrobe", "prop"]).optional() }).parse(body);
      await currentHandoffRevision(id);
      if (parsed.kind) return NextResponse.json(await offerRequirement(id, parsed.kind, parsed.query));
      throw new StudioError("validation", "Name the resource kind before searching. Nothing was listed.");
    }
    if (body.action === "accept") {
      const parsed = z.object({
        action: z.literal("accept"),
        kind: z.enum(["actor", "location", "wardrobe", "prop"]),
        id: z.string().min(1),
        shotId: z.string().optional(),
        shotIds: z.array(z.string()).optional(),
        origin: z.enum(["generated", "company"]).optional(),
        role: z.string().optional(),
      }).parse(body);
      const visualRevision = await currentHandoffRevision(id);
      await acceptResource(id, { ...parsed, visualRevision });
      return screen(id);
    }
    if (body.action === "assign") {
      const visualRevision = await currentHandoffRevision(id);
      const parsed = AssignBody.parse(body);
      await clearResource(id, { shotIds: parsed.shotIds, clear: parsed.clear, visualRevision });
      return screen(id);
    }
    if (body.action === "review-picture") {
      const parsed = z.object({
        action: z.literal("review-picture"),
        shotIds: z.array(z.string().min(1)).min(1),
        decision: z.enum(["approve", "reject"]),
        by: z.string().min(1).default("Owner"),
      }).parse(body);
      const visualRevision = await currentHandoffRevision(id);
      const record = await readVisualRecord(id);
      if (!record || record.revision !== visualRevision) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
      await reviewPicture(id, parsed.shotIds, record.proposal.pictures, { decision: parsed.decision, by: parsed.by });
      return screen(id);
    }
    if (body.action === "generate-picture") {
      const parsed = z.object({
        action: z.literal("generate-picture"),
        shotIds: z.array(z.string().min(1)).min(1),
        createMissing: z.boolean().optional(),
        regenerate: z.boolean().optional(),
      }).parse(body);
      const visualRevision = await currentHandoffRevision(id);
      const [project, record] = await Promise.all([readProject(id), readVisualRecord(id)]);
      if (!record) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
      await generatePicture(id, { shotIds: parsed.shotIds, revision: visualRevision, pictures: record.proposal.pictures, onScreen: project.shots, createMissing: parsed.createMissing, regenerate: parsed.regenerate });
      return screen(id);
    }
    if (body.action === "hand-motion") {
      const visualRevision = await currentHandoffRevision(id);
      const record = await readVisualRecord(id);
      if (!record) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
      const hand = await handToMotion(id, record.proposal.pictures, visualRevision);
      return NextResponse.json({ ...(await readShortsScreen(id)), hand });
    }
    if (body.action === "prepare") {
      const parsed = z.object({ action: z.literal("prepare"), confirmModel: z.boolean().optional() }).parse(body);
      const visualRevision = await currentHandoffRevision(id);
      const record = await readVisualRecord(id);
      if (!record) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
      const request = await preparationRequest(id, visualRevision, record.proposal.pictures);
      const reserve = textReserveUsd("openai", SHORTS_BRIEF_MODEL, PREP_INSTRUCTIONS, request.user, JOB_LIMITS.shortsProduction.maxOutputTokens);
      if (!parsed.confirmModel || !SHORTS_PRODUCTION_ACCEPTED) {
        await prepareProduction(id, { revision: visualRevision, pictures: record.proposal.pictures, chat: null, request });
        return NextResponse.json({ ...(await readShortsScreen(id)), reserveUsd: reserve, modelWaiting: Boolean(SHORTS_PRODUCTION_ACCEPTED && !parsed.confirmModel) });
      }
      assertUnderCeiling(reserve, SHORTS_BRIEF_MAX_USD, "preparation");
      const llm = directorLlm("shortsProduction");
      if (!llm) throw new StudioError("validation", "Production Manager preparation uses Astra. No model call was sent.");
      await prepareProduction(id, { revision: visualRevision, pictures: record.proposal.pictures, chat: chatFor(llm, "shortsProduction", { projectId: id }), request });
      return screen(id);
    }
    if (body.action === "override") {
      const parsed = z.object({ action: z.literal("override"), roleId: z.string().min(1), libraryId: z.string().min(1) }).parse(body);
      const visualRevision = await currentHandoffRevision(id);
      await overrideRole(id, parsed.roleId, parsed.libraryId);
      await applyPrepToShots(id, visualRevision);
      return screen(id);
    }
    if (body.action === "create-reference") {
      const parsed = z.object({ action: z.literal("create-reference"), roleId: z.string().min(1).optional(), shotIds: z.array(z.string()).optional() }).parse(body);
      await currentHandoffRevision(id);
      const prep = await readPrep(id);
      const matchesShot = (item: { occurrences: Array<{ shotIds: string[] }> }) => item.occurrences.some((occurrence) => !parsed.shotIds || occurrence.shotIds.some((shotId) => parsed.shotIds?.includes(shotId)));
      const named = prep?.roles.find((item) => item.id === parsed.roleId);
      const waiting = named?.standing === "pending-review" ? named : prep?.roles.find((item) => item.standing === "pending-review" && item.kind !== "lettering" && matchesShot(item));
      const role = named && named.standing !== "pending-review" ? named : prep?.roles.find((item) => (item.standing === "missing" || item.standing === "abstain") && item.kind !== "lettering" && matchesShot(item));
      if (!role && waiting) throw new StudioError("validation", "A matching reference is waiting for approval. Nothing was created.");
      if (!role) throw new StudioError("validation", "Prepare the storyboard before creating a reference. Nothing was created.");
      const made = await createReference(id, role.id);
      return NextResponse.json({ ...(await readShortsScreen(id)), reference: made });
    }
    if (body.action === "review-asset") {
      const parsed = z.object({
        action: z.literal("review-asset"),
        kind: z.enum(["actor", "location", "wardrobe", "prop"]),
        id: z.string().min(1),
        decision: z.enum(["approved", "rejected"]),
        by: z.string().min(1).default("Owner"),
      }).parse(body);
      if (parsed.kind === "actor") await writeActor(await reviewActorReference(await readActor(parsed.id), parsed));
      else if (parsed.kind === "location") await reviewLocationPlate(parsed.id, parsed);
      else if (parsed.kind === "wardrobe") await reviewOutfit(parsed.id, parsed);
      else await reviewProp(parsed.id, parsed);
      return screen(id);
    }
    if (body.action === "replace-asset") {
      const parsed = z.object({ action: z.literal("replace-asset"), kind: z.enum(["location", "wardrobe", "prop"]), id: z.string().min(1) }).parse(body);
      const rendered = parsed.kind === "location"
        ? await regenerateRejectedMaster(parsed.id, parsed.id, 43101, false, true)
        : parsed.kind === "wardrobe"
          ? await replaceWardrobeBoard(parsed.id)
          : await replacePropReference({ id: parsed.id, name: parsed.id, prompt: parsed.id });
      const started = !("skipped" in rendered && rendered.skipped);
      if (started) await replaceLibraryAsset(parsed.kind, parsed.id, async () => rendered);
      const replaceNote = started
        ? `A new ${parsed.kind} file was rendered for ${parsed.id}. It stays pending until you approve it.`
        : `The current ${parsed.id} file was left in place. Nothing was generated.`;
      return NextResponse.json({ ...(await readShortsScreen(id)), replaced: { id: parsed.id, started }, replaceNote });
    }
    if (body.action === "confirm-label") {
      const parsed = z.object({
        action: z.literal("confirm-label"),
        shotIds: z.array(z.string().min(1)).min(1),
        box: z.object({ xFrac: z.number(), yFrac: z.number(), wFrac: z.number(), hFrac: z.number() }),
      }).parse(body);
      await currentHandoffRevision(id);
      await confirmLabel(id, parsed.shotIds, parsed.box);
      return screen(id);
    }
    if (body.action === "adopt-picture") {
      z.object({ action: z.literal("adopt-picture") }).parse(body);
      const record = await readVisualRecord(id);
      if (!record) throw new StudioError("validation", "Accept the current visual direction before preparing resources. Nothing was saved.");
      await adoptRecoveredStill(id, record.proposal.pictures);
      return screen(id);
    }
    if (body.action === "inspect-picture") {
      const parsed = z.object({ action: z.literal("inspect-picture"), shotIds: z.array(z.string().min(1)).min(1) }).parse(body);
      await currentHandoffRevision(id);
      const saved = await savePictureGraph(id, parsed.shotIds[0]!);
      let opened = false;
      let openError = "";
      try {
        const view = await describeGeneration({ root: "projects", graphRel: saved.graphRel, label: parsed.shotIds.join(", ") });
        if (!view.found) openError = view.reason;
        else {
          await openInComfy(view);
          opened = true;
        }
      } catch (error) {
        openError = error instanceof Error ? error.message : "ComfyUI did not open.";
      }
      return NextResponse.json({ ...(await readShortsScreen(id)), graphRel: saved.graphRel, opened, openError });
    }
    return NextResponse.json({ error: "Unknown story action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
