import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { addBrand, listBrands } from "@/lib/brands/store";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const projects = await listProjects().catch(() => []);
  return NextResponse.json({ brands: await listBrands(projects.map((p) => p.brandId)) });
}

/** JSON: { name }. Adds a brand (or returns the one with that name). */
export async function POST(request: Request) {
  try {
    const { name } = (await request.json()) as { name?: string };
    return NextResponse.json({ brand: await addBrand(name ?? "") }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
