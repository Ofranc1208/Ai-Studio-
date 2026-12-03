import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { setLocations } from "@/lib/projects/locations";
import { readProject } from "@/lib/projects/store";
import { suggestLocations } from "@/lib/projects/suggest";

export const dynamic = "force-dynamic";

const Body = z.object({ locations: z.array(z.object({ locationId: z.string().min(1), why: z.string().max(400).optional() })).max(3) });

/** Save the project's 1-3 locations (first = main set). */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { locations } = Body.parse(await request.json());
    return NextResponse.json({ project: await setLocations((await context.params).id, locations) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** { action: "suggest" }: Luna's top 3 locations with reasons. Saves nothing. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    z.object({ action: z.literal("suggest") }).parse(await request.json());
    return NextResponse.json(await suggestLocations(await readProject((await context.params).id)));
  } catch (error) {
    return errorResponse(error);
  }
}
