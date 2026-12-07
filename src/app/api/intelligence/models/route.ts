import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { layerStatus, verifyModels } from "@/lib/intelligence/models";

export const dynamic = "force-dynamic";

/** Each intelligence layer, its one model and whether this API key was verified to have it (reads only; never the key). */
export async function GET() {
  try {
    return NextResponse.json({ layers: await layerStatus() });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Check models: a free GET /v1/models; saves which layer models this key can use. */
export async function POST() {
  try {
    await verifyModels();
    return NextResponse.json({ layers: await layerStatus() });
  } catch (error) {
    return errorResponse(error);
  }
}
