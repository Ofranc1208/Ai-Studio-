import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import {
  confirmCompanyOverview,
  discardCompanyOverview,
  getCompanyDiscoveryState,
  runCompanyDiscovery,
} from "@/lib/brands/business-onboarding";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const state = await getCompanyDiscoveryState((await context.params).id);
    return NextResponse.json(state);
  } catch (error) {
    return errorResponse(error);
  }
}

const Discover = z.object({ website: z.string().min(4).max(400) });
const Review = z.object({ action: z.enum(["confirm", "discard"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const { website } = Discover.parse(await request.json());
    const result = await runCompanyDiscovery(id, website);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const { action } = Review.parse(await request.json());
    if (action === "confirm") return NextResponse.json(await confirmCompanyOverview(id));
    return NextResponse.json(await discardCompanyOverview(id));
  } catch (error) {
    return errorResponse(error);
  }
}