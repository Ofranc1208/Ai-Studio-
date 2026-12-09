import { NextResponse } from "next/server";
import { listOutfits } from "@/lib/wardrobe/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const outfits = await listOutfits();
  return NextResponse.json({
    schema: "studio.wardrobe.v1",
    rules: "An outfit is not owned by an actor or a scene. A fitted look is generated when a production needs that pair, then reused while the master and outfit hashes match. Pending looks are not approved references.",
    outfits,
  });
}
