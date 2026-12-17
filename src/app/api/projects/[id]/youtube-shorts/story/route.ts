import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { readShortsScreen } from "@/lib/platforms/youtube-shorts/screen";
import { reviewShortsStory, saveShortsStory, writeMockStory } from "@/lib/platforms/youtube-shorts/head-of-story/story";
import { writeSpokenStory } from "@/lib/platforms/youtube-shorts/head-of-story/speak";
import { parseMotionProposal } from "@/lib/platforms/youtube-shorts/motion-director/contract";
import { applyMotionPlan, writeMotionPlan } from "@/lib/platforms/youtube-shorts/motion-director/plan";
import { assignShot } from "@/lib/platforms/youtube-shorts/production-manager/assign";
import { acceptResource, offerResources } from "@/lib/platforms/youtube-shorts/production-manager/resources";
import { parseVisualProposal } from "@/lib/platforms/youtube-shorts/visual-director/contract";
import { rebuildOutline } from "@/lib/platforms/youtube-shorts/visual-director/outline";
import { applyVisualPlan, writeVisualPlan } from "@/lib/platforms/youtube-shorts/visual-director/plan";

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
  shotId: z.string().min(1),
  actorId: z.string().nullable(),
  setId: z.string().nullable(),
  propIds: z.array(z.string()),
});

const SimpleBody = z.object({ action: z.enum(["mock", "outline"]) });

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

/** Owner edits, a labeled mock, or an outline rebuild. No model call and no GPU job. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const body = await request.json() as { action?: string };
    if (body.action === "mock") {
      SimpleBody.parse(body);
      await writeMockStory(id);
      await rebuildOutline(id);
      return screen(id);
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
    if (body.action === "visual") return NextResponse.json(await writeVisualPlan(id));
    if (body.action === "motion") return NextResponse.json(await writeMotionPlan(id));
    if (body.action === "apply-plan") {
      const parsed = z.object({ action: z.literal("apply-plan"), kind: z.enum(["visual", "motion"]), proposal: z.unknown() }).parse(body);
      if (parsed.kind === "visual") await applyVisualPlan(id, parseVisualProposal(JSON.stringify(parsed.proposal)));
      else await applyMotionPlan(id, parseMotionProposal(JSON.stringify(parsed.proposal)));
      return screen(id);
    }
    if (body.action === "offer") {
      const parsed = z.object({ action: z.literal("offer"), query: z.string().default("") }).parse(body);
      return NextResponse.json(await offerResources(id, parsed.query));
    }
    if (body.action === "accept") {
      const parsed = z.object({
        action: z.literal("accept"),
        kind: z.enum(["actor", "location", "wardrobe", "prop"]),
        id: z.string().min(1),
        shotId: z.string().optional(),
        origin: z.enum(["generated", "company"]).optional(),
      }).parse(body);
      await acceptResource(id, parsed);
      return screen(id);
    }
    if (body.action === "assign") {
      await assignShot(id, AssignBody.parse(body));
      return screen(id);
    }
    return NextResponse.json({ error: "Unknown story action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
