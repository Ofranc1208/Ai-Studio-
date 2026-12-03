import { NextResponse } from "next/server";
import { locationBrief } from "@/lib/locations/brief";
import { UpdateLocationFields } from "@/lib/locations/schema";
import { readLocation, updateLocation } from "@/lib/locations/store";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const l = await readLocation((await context.params).id);
    return NextResponse.json({ location: { ...l.profile, plates: l.plates, brief: locationBrief(l) } });
  } catch (error) {
    return errorResponse(error);
  }
}

/** PATCH {displayName?, mood?, goodFor?, bestFormats?, lighting?, elements?: {props?, timeOfDay?, weather?, mood?, extraDressing?}}. Plates and approvals are untouched. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const patch = UpdateLocationFields.parse(await request.json());
    const l = await updateLocation((await context.params).id, patch);
    return NextResponse.json({ location: { ...l.profile, plates: l.plates, brief: locationBrief(l) } });
  } catch (error) {
    return errorResponse(error);
  }
}
