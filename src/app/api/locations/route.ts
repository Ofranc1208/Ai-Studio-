import { NextResponse } from "next/server";
import { locationBrief } from "@/lib/locations/brief";
import { listLocations } from "@/lib/locations/store";
import { errorResponse } from "@/lib/http/responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: every location with its profile, plates and a plain-text brief (for the LLM writer and prompt builders). */
export async function GET() {
  try {
    const locations = await listLocations();
    return NextResponse.json({ locations: locations.map((l) => ({ ...l.profile, plates: l.plates, brief: locationBrief(l) })) });
  } catch (error) {
    return errorResponse(error);
  }
}
