import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { ensureGodnoseStoryImported } from "@/lib/stories/import-godnose";
import { StorySchema } from "@/lib/stories/schema";
import { listStories, writeStory } from "@/lib/stories/store";

export const dynamic = "force-dynamic";

/** List saved stories. Ensures Godnose is imported once when importGodnose=1 (default). */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const brandId = url.searchParams.get("brandId") ?? undefined;
    const includeArchived = url.searchParams.get("includeArchived") === "1";
    if (url.searchParams.get("importGodnose") !== "0") {
      await ensureGodnoseStoryImported();
    }
    const stories = await listStories({ brandId, includeArchived });
    return NextResponse.json({ stories });
  } catch (error) {
    return errorResponse(error);
  }
}

const CreateBody = z.object({
  id: z.string().min(8).max(80).optional(),
  brandId: z.string().min(1),
  label: z.string().max(200),
  source: z.string(),
}).passthrough();

export async function POST(request: Request) {
  try {
    const raw = CreateBody.parse(await request.json());
    const at = new Date().toISOString();
    const id = raw.id ?? crypto.randomUUID();
    const story = await writeStory(StorySchema.parse({
      schema: "studio.story.v1",
      storyOrigin: "",
      ownerDirection: "",
      topics: [],
      exploreSource: "",
      evaluation: null,
      pick: null,
      solRecommendedId: null,
      decisionId: null,
      projectId: null,
      stage: "story",
      titleViewIndex: 0,
      ledgerRefs: {},
      archived: false,
      ...raw,
      id,
      createdAt: at,
      updatedAt: at,
    }));
    return NextResponse.json({ story }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}