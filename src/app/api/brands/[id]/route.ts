import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http/responses";
import { readBrandProfile, saveBrandProfile } from "@/lib/brands/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json({ profile: await readBrandProfile((await context.params).id) });
  } catch (error) {
    return errorResponse(error);
  }
}

const Text = (n: number) => z.string().max(n).optional();
const List = z.array(z.string().max(200)).max(20).optional();
const Patch = z.object({
  name: Text(60),
  whatItIs: Text(800),
  audience: Text(600),
  tone: Text(400),
  doRules: List,
  dontRules: List,
  cta: Text(200),
  colors: Text(200),
  logoPath: Text(400),
  website: Text(400),
  ownerNotes: Text(8000),
  geography: Text(200),
  status: z.enum(["confirmed", "draft"]).optional(),
}).strict();

/** Save a brand profile. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json({ profile: await saveBrandProfile((await context.params).id, Patch.parse(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
