import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http/responses";
import { generateResearchAssignment, readResearchAssignment, saveResearchAssignment, readConfirmedOverview } from "@/lib/brands/business-onboarding";
import { loadResearchPromptTemplate, personalizeResearchPrompt } from "@/lib/brands/business-knowledge";
import { readBrandProfile } from "@/lib/brands/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const saved = await readResearchAssignment(id);
    if (saved) {
      return NextResponse.json({ text: saved.fullPromptMarkdown, researchFocus: saved.researchFocus, generatedAt: saved.generatedAt });
    }
    const profile = await readBrandProfile(id);
    const text = personalizeResearchPrompt(await loadResearchPromptTemplate(), profile);
    return NextResponse.json({ text, researchFocus: [], generatedAt: null });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const profile = await readBrandProfile(id);
    const overview = await readConfirmedOverview(id);
    const assignment = await generateResearchAssignment(profile, overview);
    await saveResearchAssignment(id, assignment);
    return NextResponse.json(assignment);
  } catch (error) {
    return errorResponse(error);
  }
}